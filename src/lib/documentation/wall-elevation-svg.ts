import type {Project} from '../model/types';
import {distance} from '../geometry/measure';
import {formatLength} from '../geometry/length-format';

export function generateWallElevationSvg(project:Project,wallId:string):string {
 const wall=project.walls.find(w=>w.id===wallId);if(!wall)throw new Error('Wall was not found in this project.');
 const length=distance(wall.start,wall.end),height=Math.max(.1,wall.height),pad=Math.max(.25,Math.max(length,height)*.08);
 const width=length+pad*2,viewHeight=height+pad*2;
 const x=(v:number)=>pad+v,y=(v:number)=>height+pad-v;
 const assembly=project.wallAssemblies?.find(a=>a.id===wall.assemblyId)?.name??'Unassigned assembly';
 const finish=project.finishes.find(f=>f.id===wall.finishId)?.name??'Unassigned finish';
 const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const out:string[]=['<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900" viewBox="0 0 '+width+' '+viewHeight+'">'];
 out.push('<title>Wall elevation - '+escape(wallId)+'</title><rect width="100%" height="100%" fill="white"/>');
 out.push('<rect x="'+x(0)+'" y="'+y(height)+'" width="'+length+'" height="'+height+'" fill="#e9e5dc" stroke="#242424" stroke-width=".025"/>');
 for(const opening of project.openings.filter(o=>o.wallId===wallId)){
  const left=Math.max(0,opening.offset-opening.width/2),right=Math.min(length,opening.offset+opening.width/2),bottom=Math.max(0,opening.sill),top=Math.min(height,opening.sill+opening.height);
  if(right<=left||top<=bottom)continue;
  out.push('<rect x="'+x(left)+'" y="'+y(top)+'" width="'+(right-left)+'" height="'+(top-bottom)+'" fill="white" stroke="#477b91" stroke-width=".02"/>');
  if(opening.kind==='window')out.push('<line x1="'+x(left)+'" y1="'+y((top+bottom)/2)+'" x2="'+x(right)+'" y2="'+y((top+bottom)/2)+'" stroke="#477b91" stroke-width=".015"/>');
  out.push('<text x="'+x((left+right)/2)+'" y="'+(y(top)-.08)+'" text-anchor="middle" font-size=".12" fill="#477b91">'+escape(opening.kind.toUpperCase())+'</text>');
 }
 out.push('<line x1="'+x(0)+'" y1="'+(y(0)+.15)+'" x2="'+x(length)+'" y2="'+(y(0)+.15)+'" stroke="#555" stroke-width=".012"/><text x="'+x(length/2)+'" y="'+(y(0)+.32)+'" text-anchor="middle" font-size=".12" fill="#444">'+formatLength(length,project.units,2)+'</text>');
 out.push('<text x="'+x(length+.12)+'" y="'+y(height/2)+'" font-size=".12" fill="#444">'+formatLength(height,project.units,2)+'</text>');
 out.push('<text x="'+pad+'" y="'+(viewHeight-pad*.25)+'" font-size=".12" fill="#444">'+escape(assembly)+' | '+escape(finish)+' | Level '+escape(project.levels.find(l=>l.id===wall.levelId)?.name??'unassigned')+'</text></svg>');
 return out.join('\n');
}
