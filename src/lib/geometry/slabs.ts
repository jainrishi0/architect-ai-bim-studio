import type {Point2D,FloorSlab} from '../model/types';
export function polygonArea(polygon:Point2D[]):number {
 if(polygon.length<3||polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return 0;
 let twice=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];twice+=a.x*b.y-b.x*a.y;}
 return Math.abs(twice)/2;
}
export function slabVolume(slab:FloorSlab):number {
 return Number.isFinite(slab.thickness)&&slab.thickness>0?polygonArea(slab.polygon)*slab.thickness:0;
}
