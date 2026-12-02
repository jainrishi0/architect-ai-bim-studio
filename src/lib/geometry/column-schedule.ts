import type {Project,Column} from '../model/types';
import {columnArea,columnVolume} from './columns';
import {formatLength} from './length-format';
export interface ColumnScheduleRow {id:string;level:string;shape:Column['shape'];width:number;depth:number;height:number;area:number;volume:number;}
export function buildColumnSchedule(project:Project):ColumnScheduleRow[]{return (project.columns??[]).map(c=>({id:c.id,level:project.levels.find(l=>l.id===c.levelId)?.name??'Unassigned',shape:c.shape,width:c.width,depth:c.depth,height:c.height,area:columnArea(c),volume:columnVolume(c)}));}
export function columnScheduleCsv(project:Project):string{
 const rows=[['Mark','Storey','Shape','Width','Depth','Height','Cross-section m2','Volume m3','Qty'],...buildColumnSchedule(project).map(c=>[c.id,c.level,c.shape,formatLength(c.width,project.units,3),formatLength(c.depth,project.units,3),formatLength(c.height,project.units,3),c.area.toFixed(3),c.volume.toFixed(3),'1'])];
 return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
