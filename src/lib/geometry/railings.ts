import type {Railing,Point2D} from '../model/types';
export function railingLength(r:Railing):number{return Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y);}
export function railingFootprint(r:Railing):Point2D[]{const dx=r.end.x-r.start.x,dy=r.end.y-r.start.y,len=railingLength(r);if(len<1e-8)return [];const nx=-dy/len*r.profileWidth/2,ny=dx/len*r.profileWidth/2;return[{x:r.start.x+nx,y:r.start.y+ny},{x:r.end.x+nx,y:r.end.y+ny},{x:r.end.x-nx,y:r.end.y-ny},{x:r.start.x-nx,y:r.start.y-ny}];}
export function railingPostCount(r:Railing):number{return Math.max(2,Math.ceil(railingLength(r)/r.postSpacing)+1);}
export function railingApproxVolume(r:Railing):number{const length=railingLength(r),posts=railingPostCount(r);return posts*r.profileWidth*r.profileWidth*r.height+length*r.profileWidth*r.profileWidth*2;}
