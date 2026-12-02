import type {Project,Beam} from '../model/types';
import {beamLength,beamVolume} from './beams';
import {formatLength} from './length-format';
export interface BeamScheduleRow {id:string;level:string;span:number;width:number;depth:number;elevationOffset:number;volume:number;}
export function buildBeamSchedule(project:Project):BeamScheduleRow[]{return(project.beams??[]).map(b=>({id:b.id,level:project.levels.find(l=>l.id===b.levelId)?.name??'Unassigned',span:beamLength(b),width:b.width,depth:b.depth,elevationOffset:b.elevationOffset,volume:beamVolume(b)}));}
export function beamScheduleCsv(project:Project):string{
 const rows=[['Mark','Storey','Span','Width','Depth','Beam centre offset','Volume m3','Qty'],...buildBeamSchedule(project).map(b=>[b.id,b.level,formatLength(b.span,project.units,3),formatLength(b.width,project.units,3),formatLength(b.depth,project.units,3),formatLength(b.elevationOffset,project.units,3),b.volume.toFixed(3),'1'])];
 return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
