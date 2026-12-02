import type {Project,Point2D} from '../model/types';
import {formatLength} from '../geometry/length-format';

export interface SectionLine { start:Point2D; end:Point2D; name?:string; }
interface Cut { station:number; wallId:string; wallPosition:number; level:number; height:number; thickness:number; openingCuts:{kind:string;bottom:number;top:number;width:number;offset:number}[]; }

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
  cuts.push({station:t*len,wallId:wall.id,wallPosition:u* Math.hypot(wx,wy),level:level?.elevation??0,height:Math.max(0,wall.height),thickness:Math.max(.01,wall.thickness),openingCuts:project.openings.filter(o=>o.wallId===wall.id).map(o=>({kind:o.kind,bottom:Math.max(0,o.sill),top:Math.max(0,o.sill+o.height),width:o.width,offset:o.offset}))});
 }
 cuts.sort((a,b)=>a.station-b.station);
 const maxZ=Math.max(3,...project.levels.map(l=>l.elevation+(l.height??3)),...cuts.map(c=>c.level+c.height));
 const pad=Math.max(.35,len*.04),width=len+pad*2,height=maxZ+pad*2;
 const X=(x:number)=>pad+x,Y=(z:number)=>height-pad-z;
 const esc=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 ${width} ${height}">`,'<rect width="100%" height="100%" fill="white"/>',`<title>${esc(line.name??'Section')} · ${esc(project.name)}</title>`];
 for(const level of project.levels){out.push(`<line x1="${X(0)}" y1="${Y(level.elevation)}" x2="${X(len)}" y2="${Y(level.elevation)}" stroke="#777" stroke-width=".018" stroke-dasharray=".12 .08"/><text x="${X(0)}" y="${Y(level.elevation)-.08}" font-size=".14" fill="#555">${esc(level.name)} ${formatLength(level.elevation,project.units,2)}</text>`);}
 for(const cut of cuts){
  const x=X(cut.station),base=Y(cut.level+cut.height),w=cut.thickness;
  out.push(`<rect x="${x-w/2}" y="${base}" width="${w}" height="${cut.height}" fill="#d9d4ca" stroke="#292929" stroke-width=".025"/>`);
  const wall=project.walls.find(v=>v.id===cut.wallId)!;
  const wallLength=Math.hypot(wall.end.x-wall.start.x,wall.end.y-wall.start.y);
  for(const op of project.openings.filter(o=>o.wallId===cut.wallId&&cut.wallPosition>=o.offset-o.width/2&&cut.wallPosition<=o.offset+o.width/2)){
   const opx=Math.min(wallLength,Math.max(0,op.offset)),lo=Math.max(0,op.sill),hi=Math.min(cut.height,op.sill+op.height);
   if(hi>lo)out.push(`<rect x="${x-w/2-.02}" y="${Y(cut.level+hi)}" width="${w+.04}" height="${hi-lo}" fill="white" stroke="#477b91" stroke-width=".02"/>`);
   out.push(`<text x="${x}" y="${Y(cut.level+hi)-.06}" text-anchor="middle" font-size=".11" fill="#477b91">${esc(op.kind)}</text>`);
   void opx;
  }
  out.push(`<text x="${x}" y="${base-.08}" text-anchor="middle" font-size=".13" fill="#333">${esc(cut.wallId)}</text>`);
 }
 out.push(`<text x="${pad}" y="${height-pad*.25}" font-size=".13" fill="#444">${esc(line.name??'Section')} · ${formatLength(len,project.units,2)} · diagrammatic wall cut</text></svg>`);
 return out.join('\n');
}
