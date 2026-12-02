import type { Project, Wall, Furniture, Opening, Room, FloorSlab, Column, Beam, Stair, Ramp, Railing, Roof, MEPDevice, MEPRun } from './types';
import { validateProject, type ModelIssue } from './validate';

export type ModelCommand =
  | { type:'add-wall'; wall:Wall }
  | { type:'update-wall'; wallId:string; patch:Partial<Pick<Wall,'start'|'end'|'thickness'|'height'|'finishId'|'assemblyId'|'classification'|'properties'>> }
  | { type:'delete-wall'; wallId:string }
  | { type:'add-opening'; opening:Opening }
  | { type:'update-opening'; openingId:string; patch:Partial<Pick<Opening,'offset'|'width'|'height'|'sill'|'kind'>> }
  | { type:'delete-opening'; openingId:string }
  | { type:'add-room'; room:Room }
  | { type:'update-room'; roomId:string; patch:Partial<Pick<Room,'name'|'polygon'|'levelId'|'floorFinishId'|'ceilingFinishId'|'wallFinishId'|'properties'>> }
  | { type:'delete-room'; roomId:string }
  | { type:'add-roof'; roof:Roof }
  | { type:'update-roof'; roofId:string; patch:Partial<Pick<Roof,'name'|'polygon'|'thickness'|'pitchDegrees'|'slopeDirection'|'levelId'|'elevationOffset'|'finishId'|'properties'|'form'|'ridgeAxis'|'overhang'>> }
  | { type:'delete-roof'; roofId:string }
  | { type:'add-railing'; railing:Railing }
  | { type:'update-railing'; railingId:string; patch:Partial<Pick<Railing,'start'|'end'|'height'|'profileWidth'|'postSpacing'|'baseOffset'|'levelId'|'finishId'|'properties'>> }
  | { type:'delete-railing'; railingId:string }
  | { type:'add-ramp'; ramp:Ramp }
  | { type:'update-ramp'; rampId:string; patch:Partial<Pick<Ramp,'position'|'width'|'run'|'rise'|'thickness'|'rotation'|'levelId'|'finishId'|'properties'>> }
  | { type:'delete-ramp'; rampId:string }
  | { type:'add-stair'; stair:Stair }
  | { type:'update-stair'; stairId:string; patch:Partial<Pick<Stair,'position'|'width'|'run'|'rise'|'risers'|'rotation'|'levelId'|'flights'|'landings'|'finishId'|'properties'>> }
  | { type:'delete-stair'; stairId:string }
  | { type:'add-beam'; beam:Beam }
  | { type:'update-beam'; beamId:string; patch:Partial<Pick<Beam,'start'|'end'|'width'|'depth'|'levelId'|'elevationOffset'|'finishId'|'properties'>> }
  | { type:'delete-beam'; beamId:string }
  | { type:'add-column'; column:Column }
  | { type:'update-column'; columnId:string; patch:Partial<Pick<Column,'position'|'shape'|'width'|'depth'|'height'|'rotation'|'levelId'|'finishId'|'properties'>> }
  | { type:'delete-column'; columnId:string }
  | { type:'add-slab'; slab:FloorSlab }
  | { type:'update-slab'; slabId:string; patch:Partial<Pick<FloorSlab,'name'|'polygon'|'holes'|'thickness'|'levelId'|'finishId'|'assemblyId'|'properties'>> }
  | { type:'delete-slab'; slabId:string }
  | { type:'add-mep-device'; device:MEPDevice }
  | { type:'update-mep-device'; deviceId:string; patch:Partial<Pick<MEPDevice,'name'|'kind'|'system'|'position'|'width'|'depth'|'height'|'elevation'|'rotation'|'levelId'|'flowRate'|'electricalLoad'|'properties'>> }
  | { type:'delete-mep-device'; deviceId:string }
  | { type:'add-mep-run'; run:MEPRun }
  | { type:'update-mep-run'; runId:string; patch:Partial<Pick<MEPRun,'name'|'kind'|'system'|'start'|'end'|'width'|'height'|'diameter'|'elevation'|'insulationThickness'|'levelId'|'properties'>> }
  | { type:'delete-mep-run'; runId:string }
  | { type:'add-furniture'; item:Furniture }
  | { type:'update-furniture'; furnitureId:string; patch:Partial<Pick<Furniture,'position'|'rotation'|'width'|'depth'|'height'|'levelId'|'parameters'>> }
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
      case 'add-opening':
        if(draft.openings.some(o=>o.id===command.opening.id))throw new ModelTransactionError('Opening ID already exists.');
        draft.openings.push(structuredClone(command.opening));changed.add(command.opening.id);break;
      case 'update-opening':{
        const opening=draft.openings.find(o=>o.id===command.openingId);if(!opening)throw new ModelTransactionError('Target opening was not found.');
        Object.assign(opening,structuredClone(command.patch));changed.add(command.openingId);break;
      }
      case 'delete-opening':
        if(!draft.openings.some(o=>o.id===command.openingId))throw new ModelTransactionError('Target opening was not found.');
        draft.openings=draft.openings.filter(o=>o.id!==command.openingId);changed.add(command.openingId);break;
      case 'add-room':
        if(draft.rooms.some(r=>r.id===command.room.id))throw new ModelTransactionError('Room ID already exists.');
        draft.rooms.push(structuredClone(command.room));changed.add(command.room.id);break;
      case 'update-room':{
        const room=draft.rooms.find(r=>r.id===command.roomId);if(!room)throw new ModelTransactionError('Target room was not found.');
        Object.assign(room,structuredClone(command.patch));changed.add(command.roomId);break;
      }
      case 'delete-room':
        if(!draft.rooms.some(r=>r.id===command.roomId))throw new ModelTransactionError('Target room was not found.');
        draft.rooms=draft.rooms.filter(r=>r.id!==command.roomId);changed.add(command.roomId);break;
      case 'add-roof':
        if((draft.roofs??[]).some(r=>r.id===command.roof.id))throw new ModelTransactionError('Roof ID already exists.');
        draft.roofs=[...(draft.roofs??[]),structuredClone(command.roof)];changed.add(command.roof.id);break;
      case 'update-roof':{
        const roof=draft.roofs?.find(r=>r.id===command.roofId);if(!roof)throw new ModelTransactionError('Target roof was not found.');
        Object.assign(roof,structuredClone(command.patch));changed.add(command.roofId);break;
      }
      case 'delete-roof':
        if(!(draft.roofs??[]).some(r=>r.id===command.roofId))throw new ModelTransactionError('Target roof was not found.');
        draft.roofs=(draft.roofs??[]).filter(r=>r.id!==command.roofId);changed.add(command.roofId);break;
      case 'add-railing':
        if((draft.railings??[]).some(r=>r.id===command.railing.id))throw new ModelTransactionError('Railing ID already exists.');
        draft.railings=[...(draft.railings??[]),structuredClone(command.railing)];changed.add(command.railing.id);break;
      case 'update-railing':{
        const railing=draft.railings?.find(r=>r.id===command.railingId);if(!railing)throw new ModelTransactionError('Target railing was not found.');
        Object.assign(railing,structuredClone(command.patch));changed.add(command.railingId);break;
      }
      case 'delete-railing':
        if(!(draft.railings??[]).some(r=>r.id===command.railingId))throw new ModelTransactionError('Target railing was not found.');
        draft.railings=(draft.railings??[]).filter(r=>r.id!==command.railingId);changed.add(command.railingId);break;
      case 'add-ramp':
        if((draft.ramps??[]).some(r=>r.id===command.ramp.id))throw new ModelTransactionError('Ramp ID already exists.');
        draft.ramps=[...(draft.ramps??[]),structuredClone(command.ramp)];changed.add(command.ramp.id);break;
      case 'update-ramp':{
        const ramp=draft.ramps?.find(r=>r.id===command.rampId);if(!ramp)throw new ModelTransactionError('Target ramp was not found.');
        Object.assign(ramp,structuredClone(command.patch));changed.add(command.rampId);break;
      }
      case 'delete-ramp':
        if(!(draft.ramps??[]).some(r=>r.id===command.rampId))throw new ModelTransactionError('Target ramp was not found.');
        draft.ramps=(draft.ramps??[]).filter(r=>r.id!==command.rampId);changed.add(command.rampId);break;
      case 'add-stair':
        if((draft.stairs??[]).some(st=>st.id===command.stair.id))throw new ModelTransactionError('Stair ID already exists.');
        draft.stairs=[...(draft.stairs??[]),structuredClone(command.stair)];changed.add(command.stair.id);break;
      case 'update-stair':{
        const stair=draft.stairs?.find(st=>st.id===command.stairId);if(!stair)throw new ModelTransactionError('Target stair was not found.');
        Object.assign(stair,structuredClone(command.patch));changed.add(command.stairId);break;
      }
      case 'delete-stair':
        if(!(draft.stairs??[]).some(st=>st.id===command.stairId))throw new ModelTransactionError('Target stair was not found.');
        draft.stairs=(draft.stairs??[]).filter(st=>st.id!==command.stairId);changed.add(command.stairId);break;
      case 'add-beam':
        if((draft.beams??[]).some(b=>b.id===command.beam.id))throw new ModelTransactionError('Beam ID already exists.');
        draft.beams=[...(draft.beams??[]),structuredClone(command.beam)];changed.add(command.beam.id);break;
      case 'update-beam':{
        const beam=draft.beams?.find(b=>b.id===command.beamId);if(!beam)throw new ModelTransactionError('Target beam was not found.');
        Object.assign(beam,structuredClone(command.patch));changed.add(command.beamId);break;
      }
      case 'delete-beam':
        if(!(draft.beams??[]).some(b=>b.id===command.beamId))throw new ModelTransactionError('Target beam was not found.');
        draft.beams=(draft.beams??[]).filter(b=>b.id!==command.beamId);changed.add(command.beamId);break;
      case 'add-column':
        if((draft.columns??[]).some(c=>c.id===command.column.id))throw new ModelTransactionError('Column ID already exists.');
        draft.columns=[...(draft.columns??[]),structuredClone(command.column)];changed.add(command.column.id);break;
      case 'update-column':{
        const column=draft.columns?.find(c=>c.id===command.columnId);if(!column)throw new ModelTransactionError('Target column was not found.');
        Object.assign(column,structuredClone(command.patch));changed.add(command.columnId);break;
      }
      case 'delete-column':
        if(!(draft.columns??[]).some(c=>c.id===command.columnId))throw new ModelTransactionError('Target column was not found.');
        draft.columns=(draft.columns??[]).filter(c=>c.id!==command.columnId);changed.add(command.columnId);break;
      case 'add-slab':
        if((draft.slabs??[]).some(s=>s.id===command.slab.id))throw new ModelTransactionError('Slab ID already exists.');
        draft.slabs=[...(draft.slabs??[]),structuredClone(command.slab)];changed.add(command.slab.id);break;
      case 'update-slab':{
        const slab=draft.slabs?.find(s=>s.id===command.slabId);if(!slab)throw new ModelTransactionError('Target slab was not found.');
        Object.assign(slab,structuredClone(command.patch));changed.add(command.slabId);break;
      }
      case 'delete-slab':
        if(!(draft.slabs??[]).some(s=>s.id===command.slabId))throw new ModelTransactionError('Target slab was not found.');
        draft.slabs=(draft.slabs??[]).filter(s=>s.id!==command.slabId);changed.add(command.slabId);break;
      case 'add-mep-device':
        if((draft.mepDevices??[]).some(item=>item.id===command.device.id))throw new ModelTransactionError('MEP device ID already exists.');
        draft.mepDevices=[...(draft.mepDevices??[]),structuredClone(command.device)];changed.add(command.device.id);break;
      case 'update-mep-device':{
        const device=draft.mepDevices?.find(item=>item.id===command.deviceId);if(!device)throw new ModelTransactionError('Target MEP device was not found.');
        Object.assign(device,structuredClone(command.patch));changed.add(command.deviceId);break;
      }
      case 'delete-mep-device':
        if(!(draft.mepDevices??[]).some(item=>item.id===command.deviceId))throw new ModelTransactionError('Target MEP device was not found.');
        draft.mepDevices=(draft.mepDevices??[]).filter(item=>item.id!==command.deviceId);changed.add(command.deviceId);break;
      case 'add-mep-run':
        if((draft.mepRuns??[]).some(item=>item.id===command.run.id))throw new ModelTransactionError('MEP run ID already exists.');
        draft.mepRuns=[...(draft.mepRuns??[]),structuredClone(command.run)];changed.add(command.run.id);break;
      case 'update-mep-run':{
        const run=draft.mepRuns?.find(item=>item.id===command.runId);if(!run)throw new ModelTransactionError('Target MEP run was not found.');
        Object.assign(run,structuredClone(command.patch));changed.add(command.runId);break;
      }
      case 'delete-mep-run':
        if(!(draft.mepRuns??[]).some(item=>item.id===command.runId))throw new ModelTransactionError('Target MEP run was not found.');
        draft.mepRuns=(draft.mepRuns??[]).filter(item=>item.id!==command.runId);changed.add(command.runId);break;
      case 'add-furniture':
        if(draft.furniture.some(f=>f.id===command.item.id))throw new ModelTransactionError('Furniture ID already exists.');
        draft.furniture.push(structuredClone(command.item));changed.add(command.item.id);break;
      case 'update-furniture':{
        const item=draft.furniture.find(f=>f.id===command.furnitureId);if(!item)throw new ModelTransactionError('Target furniture was not found.');
        Object.assign(item,structuredClone(command.patch));changed.add(command.furnitureId);break;
      }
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
