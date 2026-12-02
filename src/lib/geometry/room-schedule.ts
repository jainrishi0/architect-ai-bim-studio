import type {Project} from '../model/types';
export interface RoomScheduleRow {roomId:string;name:string;level:string;area:number;perimeter:number;floorFinish:string;ceilingFinish:string;}
export function buildRoomSchedule(project:Project):RoomScheduleRow[]{
 return project.rooms.map(room=>({
  roomId:room.id,name:room.name,level:project.levels.find(l=>l.id===room.levelId)?.name??'Unassigned level',
  area:room.area,perimeter:room.perimeter,
  floorFinish:project.finishes.find(f=>f.id===room.floorFinishId)?.name??'Unassigned',
  ceilingFinish:project.finishes.find(f=>f.id===room.ceilingFinishId)?.name??'Unassigned'
 })).sort((a,b)=>a.level.localeCompare(b.level)||a.name.localeCompare(b.name));
}
