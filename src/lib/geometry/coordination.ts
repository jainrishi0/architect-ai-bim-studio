import type { Furniture } from '../model/types';
import { furnitureFootprint } from './furniture';

export interface CoordinationIssue { code: 'FURNITURE_OVERLAP'; severity: 'warning'; elementId: string; relatedId: string; message: string; }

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
