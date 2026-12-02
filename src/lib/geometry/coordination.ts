import type { Furniture } from '../model/types';
import { furnitureFootprint } from './furniture';

export interface CoordinationIssue { code: 'FURNITURE_OVERLAP' | 'FURNITURE_CLEARANCE'; severity: 'warning'; elementId: string; relatedId: string; message: string; }

/** Polygon SAT overlap check, using the actual rotated furniture footprints. */
function polygonsOverlap(a: {x:number;y:number}[], b: {x:number;y:number}[]): boolean {
  for (const polygon of [a,b]) for (let i=0;i<polygon.length;i++) {
    const p=polygon[i], q=polygon[(i+1)%polygon.length], axis={x:-(q.y-p.y),y:q.x-p.x};
    const pa=a.map(v=>v.x*axis.x+v.y*axis.y), pb=b.map(v=>v.x*axis.x+v.y*axis.y);
    if (Math.max(...pa)<=Math.min(...pb)+1e-7 || Math.max(...pb)<=Math.min(...pa)+1e-7) return false;
  }
  return true;
}

/** Reports intersecting furniture on the same storey; intentionally advisory, not a code-compliance ruling. */
export function checkFurnitureOverlaps(items: Furniture[]): CoordinationIssue[] {
  const issues: CoordinationIssue[]=[];
  const footprints=items.map(item=>({item,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}));
  for(let i=0;i<footprints.length;i++)for(let j=i+1;j<footprints.length;j++){
    const a=footprints[i],b=footprints[j];
    if(a.item.levelId!==b.item.levelId)continue;
    if(polygonsOverlap(a.polygon,b.polygon))issues.push({code:'FURNITURE_OVERLAP',severity:'warning',elementId:a.item.id,relatedId:b.item.id,message:`Furniture "${a.item.kind}" overlaps "${b.item.kind}". Review placement and circulation clearance.`});
  }
  return issues;
}

function pointSegmentDistance(p:{x:number;y:number},a:{x:number;y:number},b:{x:number;y:number}):number{
 const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;if(l2<1e-12)return Math.hypot(p.x-a.x,p.y-a.y);
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2));return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function polygonDistance(a:{x:number;y:number}[],b:{x:number;y:number}[]):number{
 if(polygonsOverlap(a,b))return 0;let min=Infinity;
 for(const p of a)for(let i=0;i<b.length;i++)min=Math.min(min,pointSegmentDistance(p,b[i],b[(i+1)%b.length]));
 for(const p of b)for(let i=0;i<a.length;i++)min=Math.min(min,pointSegmentDistance(p,a[i],a[(i+1)%a.length]));
 return min;
}
/** Advisory pairwise separation check; threshold is a project design heuristic, not code certification. */
export function checkFurnitureClearances(items:Furniture[],minimumClearance=0.9):CoordinationIssue[]{
 const footprints=items.map(item=>({item,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})})),issues:CoordinationIssue[]=[];
 for(let i=0;i<footprints.length;i++)for(let j=i+1;j<footprints.length;j++){const a=footprints[i],b=footprints[j];if(a.item.levelId!==b.item.levelId||polygonsOverlap(a.polygon,b.polygon))continue;const clearance=polygonDistance(a.polygon,b.polygon);if(clearance<minimumClearance)issues.push({code:'FURNITURE_CLEARANCE',severity:'warning',elementId:a.item.id,relatedId:b.item.id,message:`Furniture pair clearance is ${(clearance*1000).toFixed(0)} mm; review against your project's circulation and accessibility criteria.`});}
 return issues;
}
