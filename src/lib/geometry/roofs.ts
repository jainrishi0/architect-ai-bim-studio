import type {Roof,Point2D} from '../model/types';
export function roofPlanArea(roof:Roof):number{let sum=0;const p=roof.polygon;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];sum+=a.x*b.y-b.x*a.y;}return Math.abs(sum)/2;}
export function roofSlopedArea(roof:Roof):number{const c=Math.cos(roof.pitchDegrees*Math.PI/180);return c>1e-6?roofPlanArea(roof)/c:Infinity;}
export function roofVolume(roof:Roof):number{return Number.isFinite(roof.thickness)&&roof.thickness>0?roofSlopedArea(roof)*roof.thickness:0;}
export function roofPitchRatio(roof:Roof):number{const t=Math.tan(roof.pitchDegrees*Math.PI/180);return t>1e-9?1/t:Infinity;}
export function roofElevationAt(roof:Roof,point:Point2D):number{const c=Math.cos(roof.slopeDirection),s=Math.sin(roof.slopeDirection),projections=roof.polygon.map(p=>p.x*c+p.y*s),min=Math.min(...projections),value=point.x*c+point.y*s;return roof.elevationOffset+(value-min)*Math.tan(roof.pitchDegrees*Math.PI/180);}
