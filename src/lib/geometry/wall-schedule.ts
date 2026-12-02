import type {Project} from '../model/types';
import {distance} from './measure';

export interface WallScheduleRow {
  wallId:string;level:string;length:number;height:number;thickness:number;grossArea:number;openingArea:number;netArea:number;
  assembly:string;finish:string;
}
export function buildWallSchedule(project:Project):WallScheduleRow[] {
  return project.walls.map(wall=>{
    const length=distance(wall.start,wall.end),grossArea=length*Math.max(0,wall.height);
    const openingArea=project.openings.filter(o=>o.wallId===wall.id).reduce((sum,o)=>sum+Math.max(0,o.width)*Math.max(0,o.height),0);
    return {wallId:wall.id,level:project.levels.find(l=>l.id===wall.levelId)?.name??'Unassigned level',length,height:wall.height,thickness:wall.thickness,grossArea,openingArea,netArea:Math.max(0,grossArea-openingArea),assembly:project.wallAssemblies?.find(a=>a.id===wall.assemblyId)?.name??'Manual / unassigned',finish:project.finishes.find(f=>f.id===wall.finishId)?.name??'Unassigned'};
  });
}
