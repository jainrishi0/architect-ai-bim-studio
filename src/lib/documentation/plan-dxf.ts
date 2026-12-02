import type {Project,Point2D} from '../model/types';
import {distance} from '../geometry/measure';
import {furnitureFootprint} from '../geometry/furniture';
import {columnFootprint} from '../geometry/columns';
import {beamFootprint} from '../geometry/beams';
import {stairFootprint} from '../geometry/stairs';
import {buildStairAssemblyGeometry,stairAssemblyFootprints} from '../geometry/stair-layouts';
import {rampFootprint} from '../geometry/ramps';
import {railingFootprint} from '../geometry/railings';
import {mepDeviceFootprint,mepRunFootprint} from '../geometry/mep';

const mm=(v:number)=>Math.round(v*1000*1000)/1000;
const pair=(code:number,value:string|number)=>String(code)+'\n'+String(value)+'\n';
function line(a:Point2D,b:Point2D,layer:string):string {
 return pair(0,'LINE')+pair(8,layer)+pair(10,mm(a.x))+pair(20,mm(a.y))+pair(30,0)+pair(11,mm(b.x))+pair(21,mm(b.y))+pair(31,0);
}
function poly(points:Point2D[],layer:string,closed=true):string {
 if(points.length<2)return '';
 let out=pair(0,'POLYLINE')+pair(8,layer)+pair(66,1)+pair(70,closed?1:0);
 for(const p of points)out+=pair(0,'VERTEX')+pair(8,layer)+pair(10,mm(p.x))+pair(20,mm(p.y))+pair(30,0);
 return out+pair(0,'SEQEND')+pair(8,layer);
}
function textEntity(p:Point2D,label:string,layer:string,height=120):string {
 return pair(0,'TEXT')+pair(8,layer)+pair(10,mm(p.x))+pair(20,mm(p.y))+pair(30,0)+pair(40,height)+pair(1,label.replace(/[\r\n]/g,' ').slice(0,240));
}
/** Exports core plan geometry as a standards-era ASCII DXF using millimetres. */
export function generatePlanDxf(project:Project):string {
 let entities='';
 for(const wall of project.walls){
  const len=distance(wall.start,wall.end),dx=(wall.end.x-wall.start.x)/(len||1),dy=(wall.end.y-wall.start.y)/(len||1);
  const cuts=project.openings.filter(o=>o.wallId===wall.id).map(o=>({a:Math.max(0,o.offset-o.width/2),b:Math.min(len,o.offset+o.width/2)})).filter(o=>o.b>o.a).sort((a,b)=>a.a-b.a);
  let cursor=0;
  const draw=(a:number,b:number)=>{if(b<=a)return;entities+=line({x:wall.start.x+dx*a,y:wall.start.y+dy*a},{x:wall.start.x+dx*b,y:wall.start.y+dy*b},'WALLS');};
  for(const cut of cuts){draw(cursor,cut.a);cursor=Math.max(cursor,cut.b);}draw(cursor,len);
 }
 for(const axis of project.grids??[])entities+=line(axis.start,axis.end,'GRID')+textEntity(axis.start,axis.bubble??axis.name,'GRID');
 for(const room of project.rooms){entities+=poly(room.polygon,'ROOMS')+textEntity(room.polygon.reduce((p,q)=>({x:p.x+q.x/room.polygon.length,y:p.y+q.y/room.polygon.length}),{x:0,y:0}),room.name+' '+room.area.toFixed(2)+' m2','ROOMS');}
 for(const slab of project.slabs??[]){entities+=poly(slab.polygon,'SLABS');for(const hole of slab.holes??[])entities+=poly(hole,'SLAB-VOIDS');}
 for(const item of project.furniture)entities+=poly(furnitureFootprint({...item,parameters:item.parameters??{}}),'FURNITURE');
 for(const column of project.columns??[])entities+=poly(columnFootprint(column),'COLUMNS');
 for(const beam of project.beams??[])entities+=poly(beamFootprint(beam),'BEAMS');
 for(const ramp of project.ramps??[])entities+=poly(rampFootprint(ramp),'RAMPS');
 for(const railing of project.railings??[])entities+=poly(railingFootprint(railing),'RAILINGS');
 for(const roof of project.roofs??[])entities+=poly(roof.polygon,'ROOFS');
 for(const run of project.mepRuns??[])entities+=poly(mepRunFootprint(run),'MEP-'+run.system.toUpperCase());
 for(const device of project.mepDevices??[])entities+=poly(mepDeviceFootprint(device),'MEP-EQUIPMENT');
  for(const stair of project.stairs??[]){
    const geometry=buildStairAssemblyGeometry(stair);
    for(const footprint of stairAssemblyFootprints(stair))entities+=poly(footprint,'STAIRS');
    for(const flight of geometry.flights)for(const tread of flight.treads)entities+=line(tread.polygon[1],tread.polygon[2],'STAIRS');
  }
 for(const dim of project.dimensions??[])entities+=line(dim.start,dim.end,'DIMENSIONS')+textEntity({x:(dim.start.x+dim.end.x)/2,y:(dim.start.y+dim.end.y)/2},distance(dim.start,dim.end).toFixed(dim.precision??2)+' m','DIMENSIONS');
 const header=pair(0,'SECTION')+pair(2,'HEADER')+pair(9,'$ACADVER')+pair(1,'AC1009')+pair(9,'$INSUNITS')+pair(70,4)+pair(0,'ENDSEC');
 const tables=pair(0,'SECTION')+pair(2,'TABLES')+pair(0,'TABLE')+pair(2,'LAYER')+pair(70,20)+['WALLS','GRID','ROOMS','SLABS','SLAB-VOIDS','FURNITURE','DIMENSIONS','COLUMNS','BEAMS','STAIRS','RAMPS','RAILINGS','ROOFS','MEP-HVAC','MEP-PLUMBING','MEP-ELECTRICAL','MEP-FIRE-PROTECTION','MEP-EQUIPMENT','MEP-LIGHTING','MEP-DATA'].map((name,i)=>pair(0,'LAYER')+pair(2,name)+pair(70,0)+pair(62,i===0?7: i===1?4: i===2?3: i===3?8: i===4?2:6)+pair(6,'CONTINUOUS')).join('')+pair(0,'ENDTAB')+pair(0,'ENDSEC');
 return header+tables+pair(0,'SECTION')+pair(2,'ENTITIES')+entities+pair(0,'ENDSEC')+pair(0,'EOF');
}
