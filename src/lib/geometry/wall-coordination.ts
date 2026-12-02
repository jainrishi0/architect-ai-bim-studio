import type {Point2D,Wall} from '../model/types';
export type WallJunctionKind='L'|'T'|'X'|'near-miss';
export interface WallJunction {wallA:string;wallB:string;kind:WallJunctionKind;point:Point2D;distance:number;}
const dist=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
function intersection(a:Wall,b:Wall):Point2D|null {
 const ax=a.end.x-a.start.x,ay=a.end.y-a.start.y,bx=b.end.x-b.start.x,by=b.end.y-b.start.y;
 const denom=ax*by-ay*bx;if(Math.abs(denom)<1e-9)return null;
 const dx=b.start.x-a.start.x,dy=b.start.y-a.start.y;
 const t=(dx*by-dy*bx)/denom,u=(dx*ay-dy*ax)/denom;
 if(t< -1e-8||t>1+1e-8||u< -1e-8||u>1+1e-8)return null;
 return {x:a.start.x+t*ax,y:a.start.y+t*ay};
}
function pointSegment(p:Point2D,w:Wall):number {
 const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,l=dx*dx+dy*dy;
 const t=Math.max(0,Math.min(1,((p.x-w.start.x)*dx+(p.y-w.start.y)*dy)/(l||1)));
 return dist(p,{x:w.start.x+t*dx,y:w.start.y+t*dy});
}
/** Reports centerline junction topology and unsnapped endpoint gaps for walls on the same level. */
export function detectWallJunctions(walls:Wall[],tolerance=.15):WallJunction[] {
 const result:WallJunction[]=[];
 for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
  const a=walls[i],b=walls[j];if(a.levelId!==b.levelId)continue;
  const cross=intersection(a,b);
  if(cross){const endA=Math.min(dist(cross,a.start),dist(cross,a.end))<1e-6,endB=Math.min(dist(cross,b.start),dist(cross,b.end))<1e-6;result.push({wallA:a.id,wallB:b.id,kind:endA&&endB?'L':endA||endB?'T':'X',point:cross,distance:0});continue;}
  const pairs=[[a.start,b.start],[a.start,b.end],[a.end,b.start],[a.end,b.end]] as const;
  let nearest:{p:Point2D;q:Point2D;d:number}|undefined;
  for(const [p,q] of pairs){const d=dist(p,q);if(!nearest||d<nearest.d)nearest={p,q,d};}
  if(nearest&&nearest.d>1e-6&&nearest.d<=tolerance&&pointSegment(nearest.p,b)<=tolerance&&pointSegment(nearest.q,a)<=tolerance)
   result.push({wallA:a.id,wallB:b.id,kind:'near-miss',point:{x:(nearest.p.x+nearest.q.x)/2,y:(nearest.p.y+nearest.q.y)/2},distance:nearest.d});
 }
 return result;
}
