import type { Point2D, Project, Room } from '../model/types';
import { furnitureFootprint } from './furniture';
import { routeCirculation, type CirculationObstacle } from './circulation';

export interface RoomPortal {
  id:string; wallId:string; roomAId:string; roomBId:string; center:Point2D;
  pointA:Point2D; pointB:Point2D; gateStart:Point2D; gateEnd:Point2D; clearWidth:number;
}
export interface BuildingCirculationOptions {
  startRoomId:string; endRoomId:string; start:Point2D; end:Point2D; clearWidth:number;
  minimumDoorWidth?:number; doorInset?:number; cellSize?:number; maxCells?:number;
  obstacles?:CirculationObstacle[];
}
export interface BuildingCirculationResult {
  status:'routed'|'blocked'; points:Point2D[]; roomIds:string[]; doorIds:string[];
  length:number; clearWidth:number; visitedCells:number; reason?:string;
}

const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
function inside(point:Point2D,polygon:Point2D[]):boolean{
  let value=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)value=!value;
  }
  return value;
}

/** Finds internal door connections from hosted door openings and room polygons. */
export function deriveRoomPortals(project:Project,minimumDoorWidth=.8,doorInset=.3):RoomPortal[]{
  if(!Number.isFinite(minimumDoorWidth)||minimumDoorWidth<=0||!Number.isFinite(doorInset)||doorInset<=0)
    throw new Error('Portal discovery needs a positive door width and room-side inset.');
  const portals:RoomPortal[]=[];
  for(const opening of project.openings){
    if(opening.kind!=='door'||opening.width+1e-8<minimumDoorWidth)continue;
    const wall=project.walls.find(item=>item.id===opening.wallId);if(!wall)continue;
    const length=distance(wall.start,wall.end);if(length<1e-8)continue;
    const tangent={x:(wall.end.x-wall.start.x)/length,y:(wall.end.y-wall.start.y)/length};
    const normal={x:-tangent.y,y:tangent.x};
    const center={x:wall.start.x+tangent.x*opening.offset,y:wall.start.y+tangent.y*opening.offset};
    const pointA={x:center.x+normal.x*doorInset,y:center.y+normal.y*doorInset};
    const pointB={x:center.x-normal.x*doorInset,y:center.y-normal.y*doorInset};
    const roomA=project.rooms.find(room=>room.levelId===wall.levelId&&inside(pointA,room.polygon));
    const roomB=project.rooms.find(room=>room.levelId===wall.levelId&&inside(pointB,room.polygon)&&room.id!==roomA?.id);
    if(!roomA||!roomB)continue;
    portals.push({id:opening.id,wallId:wall.id,roomAId:roomA.id,roomBId:roomB.id,center,pointA,pointB,
      gateStart:{x:center.x-tangent.x*opening.width/2,y:center.y-tangent.y*opening.width/2},
      gateEnd:{x:center.x+tangent.x*opening.width/2,y:center.y+tangent.y*opening.width/2},clearWidth:opening.width});
  }
  return portals;
}

function portalPoint(portal:RoomPortal,roomId:string):Point2D{
  return portal.roomAId===roomId?portal.pointA:portal.pointB;
}
function graphPath(portals:RoomPortal[],startId:string,endId:string):{rooms:string[];portals:RoomPortal[]}|null{
  if(startId===endId)return{rooms:[startId],portals:[]};
  const queue=[{roomId:startId,rooms:[startId],path:[] as RoomPortal[]}],best=new Map<string,number>([[startId,0]]);
  while(queue.length){
    queue.sort((a,b)=>a.path.length-b.path.length);
    const current=queue.shift()!;
    if(current.roomId===endId)return{rooms:current.rooms,portals:current.path};
    for(const portal of portals){
      const next=portal.roomAId===current.roomId?portal.roomBId:portal.roomBId===current.roomId?portal.roomAId:'';
      if(!next)continue;
      const cost=current.path.length+1;
      if(cost>=(best.get(next)??Infinity))continue;
      best.set(next,cost);queue.push({roomId:next,rooms:[...current.rooms,next],path:[...current.path,portal]});
    }
  }
  return null;
}

/** Routes through a same-storey room graph, using hosted doors as portals and the A* router inside each room. */
export function routeBuildingCirculation(project:Project,options:BuildingCirculationOptions):BuildingCirculationResult{
  if(!Number.isFinite(options.clearWidth)||options.clearWidth<=0)throw new Error('Building route needs a positive clear width.');
  const startRoom=project.rooms.find(room=>room.id===options.startRoomId),endRoom=project.rooms.find(room=>room.id===options.endRoomId);
  if(!startRoom||!endRoom)return{status:'blocked',points:[],roomIds:[],doorIds:[],length:0,clearWidth:options.clearWidth,visitedCells:0,reason:'Start or destination room was not found.'};
  if(startRoom.levelId!==endRoom.levelId)return{status:'blocked',points:[],roomIds:[],doorIds:[],length:0,clearWidth:options.clearWidth,visitedCells:0,reason:'Cross-storey routing needs explicit stair or lift links.'};
  const portals=deriveRoomPortals(project,options.minimumDoorWidth??options.clearWidth,options.doorInset??Math.max(.2,Math.min(.4,options.clearWidth/2)));
  const path=graphPath(portals.filter(p=>project.rooms.find(r=>r.id===p.roomAId)?.levelId===startRoom.levelId),startRoom.id,endRoom.id);
  if(!path)return{status:'blocked',points:[],roomIds:[],doorIds:[],length:0,clearWidth:options.clearWidth,visitedCells:0,reason:'No connected sequence of doors links the selected rooms.'};
  const allObstacles=options.obstacles??project.furniture.map(item=>({id:item.id,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}));
  const points:Point2D[]=[],doorIds:string[]=[];let visitedCells=0;
  for(let index=0;index<path.rooms.length;index++){
    const room=project.rooms.find(item=>item.id===path.rooms[index])!;
    const incoming=index>0?path.portals[index-1]:null,outgoing=index<path.portals.length?path.portals[index]:null;
    const start=incoming?portalPoint(incoming,room.id):options.start;
    const end=outgoing?portalPoint(outgoing,room.id):options.end;
    const roomPortals=portals.filter(p=>p.roomAId===room.id||p.roomBId===room.id);
    const gates=roomPortals.map(p=>({start:p.gateStart,end:p.gateEnd}));
    const obstacles=allObstacles.filter(item=>item.id!==room.id);
    const result=routeCirculation({start,end,boundary:room.polygon,boundaryGates:gates,obstacles,
      clearWidth:options.clearWidth,cellSize:options.cellSize??.1,maxCells:options.maxCells});
    visitedCells+=result.visitedCells;
    if(result.status!=='routed')return{status:'blocked',points:[],roomIds:path.rooms,doorIds:path.portals.map(p=>p.id),
      length:0,clearWidth:options.clearWidth,visitedCells,reason:'A clear-width path could not be found inside room '+room.name+'.'};
    if(points.length)points.push(result.points[0]);else points.push(...result.points);
    points.push(...result.points.slice(1));
    if(outgoing){points.push(outgoing.center);doorIds.push(outgoing.id);}
  }
  let length=0;for(let i=1;i<points.length;i++)length+=distance(points[i-1],points[i]);
  return{status:'routed',points,roomIds:path.rooms,doorIds,length,clearWidth:options.clearWidth,visitedCells};
}
