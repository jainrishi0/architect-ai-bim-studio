import type {Project,Point2D} from '../model/types';
import {formatLength} from '../geometry/length-format';
import {roofElevationAt} from '../geometry/roofs';
import { buildStairAssemblyGeometry } from '../geometry/stair-layouts';

export interface SectionLine { start:Point2D; end:Point2D; name?:string; }
interface Cut { station:number; wallId:string; wallPosition:number; level:number; height:number; thickness:number; }

/** Produces an editable-vector section diagram from a straight plan cut.
 * Walls intersected by the cut are shown in elevation at their station.
 * This is a diagrammatic cut; it is not yet a complete BIM solid-cut engine.
 */
export function generateSectionSvg(project:Project,line:SectionLine):string {
 const vx=line.end.x-line.start.x,vy=line.end.y-line.start.y,len=Math.hypot(vx,vy);
 if(!Number.isFinite(len)||len<1e-6)throw new Error('Section line must have a non-zero length.');
 const cuts:Cut[]=[];
 for(const wall of project.walls){
  const wx=wall.end.x-wall.start.x,wy=wall.end.y-wall.start.y,den=vx*wy-vy*wx;
  if(Math.abs(den)<1e-8)continue;
  const dx=wall.start.x-line.start.x,dy=wall.start.y-line.start.y;
  const t=(dx*wy-dy*wx)/den,u=(dx*vy-dy*vx)/den;
  if(t<0||t>1||u<0||u>1)continue;
  const level=project.levels.find(l=>l.id===wall.levelId);
  const wallLength=Math.hypot(wx,wy),sinAngle=Math.abs(den)/(len*wallLength||1);
  cuts.push({station:t*len,wallId:wall.id,wallPosition:u*wallLength,level:level?.elevation??0,height:Math.max(0,wall.height),thickness:Math.max(.01,wall.thickness)/Math.max(.05,sinAngle)});
 }
 cuts.sort((a,b)=>a.station-b.station);
 const maxZ=Math.max(3,...project.levels.map(l=>l.elevation+(l.height??3)),...cuts.map(c=>c.level+c.height));
 const pad=Math.max(.35,len*.04),width=len+pad*2,height=maxZ+pad*2;
 const X=(x:number)=>pad+x,Y=(z:number)=>height-pad-z;
 const esc=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 ${width} ${height}">`,'<rect width="100%" height="100%" fill="white"/>',`<title>${esc(line.name??'Section')} · ${esc(project.name)}</title>`];
 // Cut slab profiles by partitioning the section line at every outer/void boundary.
 const ringCuts=(ring:Point2D[])=>{const values:number[]=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],ex=b.x-a.x,ey=b.y-a.y,den=vx*ey-vy*ex;if(Math.abs(den)<1e-9)continue;const ax=a.x-line.start.x,ay=a.y-line.start.y,t=(ax*ey-ay*ex)/den,u=(ax*vy-ay*vx)/den;if(t>=0&&t<=1&&u>=0&&u<=1)values.push(t);}return values;};
 const inside=(p:Point2D,ring:Point2D[])=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;};
 for(const slab of project.slabs??[]){const rings=[slab.polygon,...(slab.holes??[])],ts=[0,1,...rings.flatMap(ringCuts)].sort((a,b)=>a-b),level=project.levels.find(l=>l.id===slab.levelId)?.elevation??0;for(let i=0;i<ts.length-1;i++){const a=ts[i],b=ts[i+1];if(b-a<1e-7)continue;const t=(a+b)/2,p={x:line.start.x+vx*t,y:line.start.y+vy*t};if(!inside(p,slab.polygon)||(slab.holes??[]).some(h=>inside(p,h)))continue;out.push(`<rect x="${X(a*len)}" y="${Y(level)}" width="${(b-a)*len}" height="${Math.max(.01,slab.thickness)}" fill="#c5bcae" stroke="#635d53" stroke-width=".02"/>`);}}

 for(const level of project.levels){out.push(`<line x1="${X(0)}" y1="${Y(level.elevation)}" x2="${X(len)}" y2="${Y(level.elevation)}" stroke="#777" stroke-width=".018" stroke-dasharray=".12 .08"/><text x="${X(0)}" y="${Y(level.elevation)-.08}" font-size=".14" fill="#555">${esc(level.name)} ${formatLength(level.elevation,project.units,2)}</text>`);}
 for(const roof of project.roofs??[]){
  const ts=[0,1,...ringCuts(roof.polygon)].sort((a,b)=>a-b),level=project.levels.find(l=>l.id===roof.levelId)?.elevation??0;
  for(let i=0;i<ts.length-1;i++){const a=ts[i],b=ts[i+1];if(b-a<1e-7)continue;const mid=(a+b)/2,p={x:line.start.x+vx*mid,y:line.start.y+vy*mid};if(!inside(p,roof.polygon))continue;
   const p0={x:line.start.x+vx*a,y:line.start.y+vy*a},p1={x:line.start.x+vx*b,y:line.start.y+vy*b},z0=level+roofElevationAt(roof,p0),z1=level+roofElevationAt(roof,p1);
   const pts=[`${X(a*len)},${Y(z0)}`,`${X(b*len)},${Y(z1)}`,`${X(b*len)},${Y(z1-roof.thickness)}`,`${X(a*len)},${Y(z0-roof.thickness)}`];
   out.push(`<polygon points="${pts.join(' ')}" fill="#8b8d9c" fill-opacity=".55" stroke="#656777" stroke-width=".025"/><text x="${X((a+b)*len/2)}" y="${Y(Math.max(z0,z1))-.08}" text-anchor="middle" font-size=".12" fill="#5b5d6d">${esc(roof.id)} · ${esc(roof.name)} · ${roof.pitchDegrees}°</text>`);
  }
 }
 for(const railing of project.railings??[]){
  const rx=railing.end.x-railing.start.x,ry=railing.end.y-railing.start.y,rlen=Math.hypot(rx,ry),ux=rx/(rlen||1),uy=ry/(rlen||1),dot=ux*vx/len+uy*vy/len,cross=ux*(line.start.y-railing.start.y)-uy*(line.start.x-railing.start.x);
  if(rlen<1e-6||Math.abs(dot)<.9||Math.abs(cross)>railing.profileWidth/2)continue;
  const level=project.levels.find(l=>l.id===railing.levelId)?.elevation??0,t0=((railing.start.x-line.start.x)*vx+(railing.start.y-line.start.y)*vy)/len,t1=t0+rlen*dot,base=level+railing.baseOffset;
  for(const z of [base+railing.height,base+railing.height*.52])out.push(`<line x1="${X(t0)}" y1="${Y(z)}" x2="${X(t1)}" y2="${Y(z)}" stroke="#b79a6a" stroke-width=".045"/>`);
  const n=Math.max(2,Math.ceil(rlen/railing.postSpacing)+1);for(let i=0;i<n;i++){const t=t0+(t1-t0)*i/(n-1);out.push(`<line x1="${X(t)}" y1="${Y(base)}" x2="${X(t)}" y2="${Y(base+railing.height)}" stroke="#8c744f" stroke-width=".035"/>`);}
 }
 for(const ramp of project.ramps??[]){
  const sx=Math.cos(ramp.rotation),sy=Math.sin(ramp.rotation),cross=sx*(line.start.y-ramp.position.y)-sy*(line.start.x-ramp.position.x),dot=sx*vx/len+sy*vy/len;
  if(Math.abs(dot)<.9||Math.abs(cross)>ramp.width/2)continue;
  const level=project.levels.find(l=>l.id===ramp.levelId)?.elevation??0,baseT=((ramp.position.x-line.start.x)*vx+(ramp.position.y-line.start.y)*vy)/(len*len),t0=baseT*len,t1=t0+ramp.run*dot,z0=level,z1=level+ramp.rise;
  const pts=[`${X(t0)},${Y(z0)}`,`${X(t1)},${Y(z1)}`,`${X(t1)},${Y(z1-ramp.thickness)}`,`${X(t0)},${Y(z0-ramp.thickness)}`];
  out.push(`<polygon points="${pts.join(' ')}" fill="#8ba7a1" fill-opacity=".65" stroke="#4e6f68" stroke-width=".025"/><text x="${X((t0+t1)/2)}" y="${Y(Math.max(z0,z1))-.08}" text-anchor="middle" font-size=".12" fill="#42635c">${esc(ramp.id)} · slope ${(ramp.rise/ramp.run*100).toFixed(1)}%</text>`);
 }
  for(const stair of project.stairs??[]){
   let assembly;try{assembly=buildStairAssemblyGeometry(stair);}catch{continue;}
   const level=project.levels.find(l=>l.id===stair.levelId)?.elevation??0;
   for(const flight of assembly.flights){
    for(const tread of flight.treads){
     const a=tread.polygon[0],b=tread.polygon[1],dx=b.x-a.x,dy=b.y-a.y,depth=Math.hypot(dx,dy);
     if(depth<1e-8)continue;
     const parallel=Math.abs((dx*vx+dy*vy)/(depth*len));
     const cross=Math.abs(vx*(tread.center.y-line.start.y)-vy*(tread.center.x-line.start.x))/len;
     if(parallel<.9||cross>flight.width/2)continue;
     const sa=((a.x-line.start.x)*vx+(a.y-line.start.y)*vy)/len;
     const sb=((b.x-line.start.x)*vx+(b.y-line.start.y)*vy)/len;
     const lo=Math.min(sa,sb),hi=Math.max(sa,sb),z=level+tread.elevation;
     out.push(`<line x1="${X(lo)}" y1="${Y(z)}" x2="${X(hi)}" y2="${Y(z)}" stroke="#766b58" stroke-width=".045"/><line x1="${X(hi)}" y1="${Y(z-flight.riserHeight)}" x2="${X(hi)}" y2="${Y(z)}" stroke="#766b58" stroke-width=".035"/>`);
    }
   }
   for(const landing of assembly.landings){
    const p=landing.polygon,a=p[0],b=p[1],edge=Math.hypot(b.x-a.x,b.y-a.y);
    const center={x:p.reduce((sum,q)=>sum+q.x/4,0),y:p.reduce((sum,q)=>sum+q.y/4,0)};
    const cross=Math.abs(vx*(center.y-line.start.y)-vy*(center.x-line.start.x))/len;
    const parallel=Math.abs(((b.x-a.x)*vx+(b.y-a.y)*vy)/(Math.max(1e-8,edge)*len));
    if(parallel<.9||cross>Math.hypot(p[2].x-b.x,p[2].y-b.y)/2)continue;
    const s0=((a.x-line.start.x)*vx+(a.y-line.start.y)*vy)/len,s1=((b.x-line.start.x)*vx+(b.y-line.start.y)*vy)/len;
    out.push(`<line x1="${X(Math.min(s0,s1))}" y1="${Y(level+landing.elevation)}" x2="${X(Math.max(s0,s1))}" y2="${Y(level+landing.elevation)}" stroke="#766b58" stroke-width=".05"/>`);
   }
   out.push(`<text x="${X(0)}" y="${Y(level+assembly.totalRise)-.1}" font-size=".13" fill="#514b40">${esc(stair.id)} · ${assembly.flights.length} flights</text>`);
  }
 for(const beam of project.beams??[]){
  const bx=beam.end.x-beam.start.x,by=beam.end.y-beam.start.y,den=vx*by-vy*bx;if(Math.abs(den)<1e-8)continue;
  const ax=beam.start.x-line.start.x,ay=beam.start.y-line.start.y,t=(ax*by-ay*bx)/den,u=(ax*vy-ay*vx)/den;if(t<0||t>1||u<0||u>1)continue;
  const span=Math.hypot(bx,by),sinAngle=Math.abs(den)/(len*span||1),cutWidth=beam.width/Math.max(.05,sinAngle),level=project.levels.find(l=>l.id===beam.levelId)?.elevation??0,z=level+beam.elevationOffset;
  out.push(`<rect x="${X(t*len-cutWidth/2)}" y="${Y(z+beam.depth/2)}" width="${cutWidth}" height="${beam.depth}" fill="#a9a7a1" stroke="#424249" stroke-width=".025"/><text x="${X(t*len)}" y="${Y(z+beam.depth/2)-.06}" text-anchor="middle" font-size=".12" fill="#444">${esc(beam.id)}</text>`);
 }
 for(const cut of cuts){
  const x=X(cut.station),base=Y(cut.level+cut.height),w=cut.thickness;
  out.push(`<rect x="${x-w/2}" y="${base}" width="${w}" height="${cut.height}" fill="#d9d4ca" stroke="#292929" stroke-width=".025"/>`);
  for(const op of project.openings.filter(o=>o.wallId===cut.wallId&&cut.wallPosition>=o.offset-o.width/2&&cut.wallPosition<=o.offset+o.width/2)){
   const lo=Math.max(0,op.sill),hi=Math.min(cut.height,op.sill+op.height);
   if(hi>lo)out.push(`<rect x="${x-w/2-.02}" y="${Y(cut.level+hi)}" width="${w+.04}" height="${hi-lo}" fill="white" stroke="#477b91" stroke-width=".02"/>`);
   out.push(`<text x="${x}" y="${Y(cut.level+hi)-.06}" text-anchor="middle" font-size=".11" fill="#477b91">${esc(op.kind)}</text>`);
  }
  out.push(`<text x="${x}" y="${base-.08}" text-anchor="middle" font-size=".13" fill="#333">${esc(cut.wallId)}</text>`);
 }
 out.push(`<text x="${pad}" y="${height-pad*.25}" font-size=".13" fill="#444">${esc(line.name??'Section')} · ${formatLength(len,project.units,2)} · diagrammatic wall cut</text></svg>`);
 return out.join('\n');
}
