import type { Project, Point2D } from '../model/types';
import { distance } from '../geometry/measure';
import { formatLength } from '../geometry/length-format';
import { furnitureFootprint } from '../geometry/furniture';
import { columnFootprint } from '../geometry/columns';
import { beamFootprint } from '../geometry/beams';
import { stairFootprint } from '../geometry/stairs';
import { buildStairAssemblyGeometry, stairAssemblyFootprints } from '../geometry/stair-layouts';
import { rampFootprint } from '../geometry/ramps';
import { railingFootprint } from '../geometry/railings';
import { mepDeviceFootprint, mepRunFootprint } from '../geometry/mep';

const escapeXml=(v:unknown)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function generatePlanSvg(project:Project):string {
  const points:Point2D[]=[];
  project.walls.forEach(w=>points.push(w.start,w.end));
  project.rooms.forEach(r=>points.push(...r.polygon));
  (project.slabs??[]).forEach(s=>points.push(...s.polygon));
  (project.grids??[]).forEach(g=>points.push(g.start,g.end));
  (project.dimensions??[]).forEach(d=>points.push(d.start,d.end));
  project.furniture.forEach(f=>points.push(...furnitureFootprint({...f,parameters:f.parameters??{}})));
  (project.columns??[]).forEach(c=>points.push(...columnFootprint(c)));
  (project.beams??[]).forEach(b=>points.push(...beamFootprint(b)));
  (project.stairs??[]).forEach(st=>points.push(...stairAssemblyFootprints(st).flat()));
  (project.ramps??[]).forEach(r=>points.push(...rampFootprint(r)));
  (project.railings??[]).forEach(r=>points.push(...railingFootprint(r)));
  (project.roofs??[]).forEach(r=>points.push(...r.polygon));
  (project.mepDevices??[]).forEach(d=>points.push(...mepDeviceFootprint(d)));
  (project.mepRuns??[]).forEach(r=>points.push(...mepRunFootprint(r)));
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const minX=points.length?Math.min(...xs):-2,maxX=points.length?Math.max(...xs):2;
  const minY=points.length?Math.min(...ys):-2,maxY=points.length?Math.max(...ys):2;
  const pad=Math.max(.5,Math.max(maxX-minX,maxY-minY)*.08);
  const left=minX-pad,top=maxY+pad,width=Math.max(.5,maxX-minX+pad*2),height=Math.max(.5,maxY-minY+pad*2);
  const X=(x:number)=>x-left,Y=(y:number)=>top-y;
  const xy=(p:Point2D)=>X(p.x).toFixed(4)+','+Y(p.y).toFixed(4);
  const out:string[]=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 '+width.toFixed(4)+' '+height.toFixed(4)+'">'];
  out.push('<title>'+escapeXml(project.name)+' - Plan</title><rect width="100%" height="100%" fill="#fff"/>');
  for(const slab of project.slabs??[]){const color=project.finishes.find(f=>f.id===slab.finishId)?.colorHex??'#e3dfd5';const rings=[slab.polygon,...(slab.holes??[])];const path=rings.map(r=>'M '+r.map(xy).join(' L ')+' Z').join(' ');out.push('<path d="'+path+'" fill="'+escapeXml(color)+'" fill-opacity=".55" fill-rule="evenodd" stroke="#8c867b" stroke-width=".012"/>');}
  for(const room of project.rooms)out.push('<polygon points="'+room.polygon.map(xy).join(' ')+'" fill="#f6f4ee" stroke="#777" stroke-width=".012"/>');
  for(const axis of project.grids??[])out.push('<line x1="'+X(axis.start.x)+'" y1="'+Y(axis.start.y)+'" x2="'+X(axis.end.x)+'" y2="'+Y(axis.end.y)+'" stroke="#71919c" stroke-width=".01" stroke-dasharray=".08 .05"/><text x="'+X(axis.start.x)+'" y="'+(Y(axis.start.y)-.12)+'" font-size=".12" fill="#527783">'+escapeXml(axis.bubble??axis.name)+'</text>');
  for(const wall of project.walls){
    const len=distance(wall.start,wall.end),dx=(wall.end.x-wall.start.x)/(len||1),dy=(wall.end.y-wall.start.y)/(len||1);
    const openings=project.openings.filter(o=>o.wallId===wall.id).sort((a,b)=>a.offset-b.offset);
    let cursor=0;
    const draw=(a:number,b:number)=>{if(b<=a)return;const p1={x:wall.start.x+dx*a,y:wall.start.y+dy*a},p2={x:wall.start.x+dx*b,y:wall.start.y+dy*b};out.push('<line x1="'+X(p1.x)+'" y1="'+Y(p1.y)+'" x2="'+X(p2.x)+'" y2="'+Y(p2.y)+'" stroke="#292929" stroke-width="'+Math.max(.025,wall.thickness)+'" stroke-linecap="square"/>');};
    for(const o of openings){const a=Math.max(cursor,o.offset-o.width/2),b=Math.min(len,o.offset+o.width/2);draw(cursor,a);if(b>a)out.push('<line x1="'+X(wall.start.x+dx*a)+'" y1="'+Y(wall.start.y+dy*a)+'" x2="'+X(wall.start.x+dx*b)+'" y2="'+Y(wall.start.y+dy*b)+'" stroke="#fff" stroke-width="'+Math.max(.04,wall.thickness+.02)+'"/>');cursor=Math.max(cursor,b);}
    draw(cursor,len);
  }
  for(const item of project.furniture)out.push('<polygon points="'+furnitureFootprint({...item,parameters:item.parameters??{}}).map(xy).join(' ')+'" fill="#d6cdbf" fill-opacity=".65" stroke="#776957" stroke-width=".012"/>');
  for(const column of project.columns??[])out.push('<polygon points="'+columnFootprint(column).map(xy).join(' ')+'" fill="#8d8e92" stroke="#303036" stroke-width=".025"/>');
  for(const beam of project.beams??[])out.push('<polygon points="'+beamFootprint(beam).map(xy).join(' ')+'" fill="#a8a9ad" stroke="#55565c" stroke-width=".02"/>');
  for(const ramp of project.ramps??[])out.push('<polygon points="'+rampFootprint(ramp).map(xy).join(' ')+'" fill="#7d9f9b" fill-opacity=".55" stroke="#4f6f6a" stroke-width=".02"/>');
  for(const railing of project.railings??[])out.push('<polygon points="'+railingFootprint(railing).map(xy).join(' ')+'" fill="#c3a77c" fill-opacity=".7" stroke="#9d8055" stroke-width=".015"/>');
  for(const roof of project.roofs??[])out.push('<polygon points="'+roof.polygon.map(xy).join(' ')+'" fill="#8b8d9c" fill-opacity=".25" stroke="#77798a" stroke-width=".02"/>');
  for(const run of project.mepRuns??[])out.push('<polygon points="'+mepRunFootprint(run).map(xy).join(' ')+'" fill="'+(run.system==='hvac'?'#4f8497':run.system==='plumbing'?'#4f9da8':run.system==='electrical'?'#b18a50':run.system==='fire-protection'?'#b75d58':'#8b7ab5')+'" fill-opacity=".55" stroke="#33434b" stroke-width=".012"><title>'+escapeXml(run.name)+' · '+escapeXml(run.kind)+'</title></polygon>');
  for(const device of project.mepDevices??[])out.push('<polygon points="'+mepDeviceFootprint(device).map(xy).join(' ')+'" fill="#7e9b9d" fill-opacity=".7" stroke="#34535a" stroke-width=".018"><title>'+escapeXml(device.name)+' · '+escapeXml(device.kind)+'</title></polygon>');
  for(const stair of project.stairs??[]){
    const geometry=buildStairAssemblyGeometry(stair);
    for(const flight of geometry.flights){
      out.push('<polygon points="'+flight.footprint.map(xy).join(' ')+'" fill="#b7b2a8" fill-opacity=".55" stroke="#77736a" stroke-width=".02"/>');
      for(const tread of flight.treads){const a=tread.polygon[1],b=tread.polygon[2];out.push('<line x1="'+X(a.x)+'" y1="'+Y(a.y)+'" x2="'+X(b.x)+'" y2="'+Y(b.y)+'" stroke="#77736a" stroke-width=".012"/>');}
    }
    for(const landing of geometry.landings)out.push('<polygon points="'+landing.polygon.map(xy).join(' ')+'" fill="#b7b2a8" fill-opacity=".55" stroke="#77736a" stroke-width=".02"/>');
  }
  for(const dim of project.dimensions??[]){const length=distance(dim.start,dim.end).toFixed(dim.precision??2);out.push('<line x1="'+X(dim.start.x)+'" y1="'+Y(dim.start.y)+'" x2="'+X(dim.end.x)+'" y2="'+Y(dim.end.y)+'" stroke="#426d82" stroke-width=".008"/><text x="'+((X(dim.start.x)+X(dim.end.x))/2)+'" y="'+((Y(dim.start.y)+Y(dim.end.y))/2-.04)+'" text-anchor="middle" font-size=".10" fill="#426d82">'+escapeXml(dim.prefix??'')+escapeXml(formatLength(distance(dim.start,dim.end),project.units,dim.precision??2))+escapeXml(dim.suffix??'')+'</text>');}
  for(const room of project.rooms){const center=room.polygon.reduce((a,p)=>({x:a.x+p.x/room.polygon.length,y:a.y+p.y/room.polygon.length}),{x:0,y:0});out.push('<text x="'+X(center.x)+'" y="'+Y(center.y)+'" text-anchor="middle" font-size=".14" fill="#333">'+escapeXml(room.name)+' - '+room.area.toFixed(2)+' m2</text>');}
  out.push('<text x="'+pad+'" y="'+(height-pad*.3)+'" font-size=".12" fill="#555">'+escapeXml(project.name)+' | Model-derived plan | SVG</text></svg>');
  return out.join('\n');
}
