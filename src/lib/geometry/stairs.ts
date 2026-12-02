import type {Stair,Point2D} from '../model/types';
export function stairTreadDepth(stair:Stair):number{return stair.risers>0?stair.run/stair.risers:0;}
export function stairRiserHeight(stair:Stair):number{return stair.risers>0?stair.rise/stair.risers:0;}
export function stairFootprint(stair:Stair):Point2D[]{
 const c=Math.cos(stair.rotation),s=Math.sin(stair.rotation),local=[{x:0,y:0},{x:stair.run,y:0},{x:stair.run,y:stair.width},{x:0,y:stair.width}];
 return local.map(p=>({x:stair.position.x+p.x*c-p.y*s,y:stair.position.y+p.x*s+p.y*c}));
}
export function stairPlanArea(stair:Stair):number{return Math.max(0,stair.run)*Math.max(0,stair.width);}
export function stairSlopeDegrees(stair:Stair):number{return Math.atan2(stair.rise,stair.run)*180/Math.PI;}
export function stairApproxVolume(stair:Stair):number{return stairPlanArea(stair)*Math.max(0,stair.rise)/2;}
