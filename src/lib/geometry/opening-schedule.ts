import type {Project} from '../model/types';
import {formatLength} from '../geometry/length-format';
export interface OpeningScheduleRow { id:string; kind:'door'|'window'; hostWallId:string; level:string; width:number; height:number; sill:number; offset:number; }
export function buildOpeningSchedule(project:Project):OpeningScheduleRow[] {
 return project.openings.map(o=>({id:o.id,kind:o.kind,hostWallId:o.wallId,level:project.levels.find(l=>l.id===project.walls.find(w=>w.id===o.wallId)?.levelId)?.name??'Unassigned',width:o.width,height:o.height,sill:o.sill,offset:o.offset}));
}
export function openingScheduleCsv(project:Project):string {
 const headers=['Mark','Type','Host wall','Storey','Width','Height','Sill height','Wall offset','Qty'];
 const rows=buildOpeningSchedule(project).map(r=>[r.id,r.kind,r.hostWallId,r.level,formatLength(r.width,project.units,3),formatLength(r.height,project.units,3),formatLength(r.sill,project.units,3),formatLength(r.offset,project.units,3),'1']);
 return [headers,...rows].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
