import type { Project, Wall, Furniture } from './types';
import { validateProject, type ModelIssue } from './validate';

export type ModelCommand =
  | { type:'add-wall'; wall:Wall }
  | { type:'update-wall'; wallId:string; patch:Partial<Pick<Wall,'start'|'end'|'thickness'|'height'|'finishId'|'assemblyId'|'classification'|'properties'>> }
  | { type:'delete-wall'; wallId:string }
  | { type:'add-furniture'; item:Furniture }
  | { type:'delete-furniture'; furnitureId:string }
  | { type:'assign-wall-assembly'; wallId:string; assemblyId?:string }
  | { type:'assign-room-finish'; roomId:string; surface:'floor'|'ceiling'; finishId?:string };

export interface ModelTransactionResult {
  project:Project; previous:Project; changedElementIds:string[]; commandCount:number;
}
export class ModelTransactionError extends Error {
  constructor(message:string,public readonly issues:ModelIssue[]=[]){super(message);this.name='ModelTransactionError';}
}

/** Applies a proposed batch to an isolated copy; validation failure leaves the caller's model untouched. */
export function applyModelTransaction(project:Project,commands:ModelCommand[]):ModelTransactionResult {
  if(!commands.length)throw new ModelTransactionError('Transaction contains no commands.');
  const previous=structuredClone(project),draft=structuredClone(project),changed=new Set<string>();
  for(const command of commands){
    switch(command.type){
      case 'add-wall':
        if(draft.walls.some(w=>w.id===command.wall.id))throw new ModelTransactionError('Wall ID already exists.');
        draft.walls.push(structuredClone(command.wall));changed.add(command.wall.id);break;
      case 'update-wall':{
        const index=draft.walls.findIndex(w=>w.id===command.wallId);if(index<0)throw new ModelTransactionError('Target wall was not found.');
        draft.walls[index]={...draft.walls[index],...structuredClone(command.patch)};changed.add(command.wallId);break;
      }
      case 'delete-wall':
        if(!draft.walls.some(w=>w.id===command.wallId))throw new ModelTransactionError('Target wall was not found.');
        draft.walls=draft.walls.filter(w=>w.id!==command.wallId);draft.openings=draft.openings.filter(o=>o.wallId!==command.wallId);changed.add(command.wallId);break;
      case 'add-furniture':
        if(draft.furniture.some(f=>f.id===command.item.id))throw new ModelTransactionError('Furniture ID already exists.');
        draft.furniture.push(structuredClone(command.item));changed.add(command.item.id);break;
      case 'delete-furniture':
        if(!draft.furniture.some(f=>f.id===command.furnitureId))throw new ModelTransactionError('Target furniture was not found.');
        draft.furniture=draft.furniture.filter(f=>f.id!==command.furnitureId);changed.add(command.furnitureId);break;
      case 'assign-wall-assembly':{
        const wall=draft.walls.find(w=>w.id===command.wallId);if(!wall)throw new ModelTransactionError('Target wall was not found.');
        const assembly=draft.wallAssemblies?.find(a=>a.id===command.assemblyId);
        if(command.assemblyId&&!assembly)throw new ModelTransactionError('Requested assembly does not exist.');
        wall.assemblyId=assembly?.id;if(assembly)wall.thickness=assembly.layers.reduce((sum,l)=>sum+l.thickness,0);changed.add(wall.id);break;
      }
      case 'assign-room-finish':{
        const room=draft.rooms.find(r=>r.id===command.roomId);if(!room)throw new ModelTransactionError('Target room was not found.');
        if(command.finishId&&!draft.finishes.some(f=>f.id===command.finishId))throw new ModelTransactionError('Requested finish does not exist.');
        if(command.surface==='floor')room.floorFinishId=command.finishId;else room.ceilingFinishId=command.finishId;changed.add(room.id);break;
      }
      default: throw new ModelTransactionError('Unsupported model command type.');
    }
  }
  const issues=validateProject(draft),errors=issues.filter(issue=>issue.severity==='error');
  if(errors.length)throw new ModelTransactionError('Transaction rejected: resulting model contains validation errors.',errors);
  draft.updatedAt=new Date().toISOString();
  return {project:draft,previous,changedElementIds:[...changed],commandCount:commands.length};
}
