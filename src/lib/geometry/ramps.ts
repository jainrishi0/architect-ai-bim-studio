import type {Ramp,Point2D} from '../model/types';
export function rampFootprint(ramp:Ramp):Point2D[]{const c=Math.cos(ramp.rotation),s=Math.sin(ramp.rotation),p=[{x:0,y:0},{x:ramp.run,y:0},{x:ramp.run,y:ramp.width},{x:0,y:ramp.width}];return p.map(v=>({x:ramp.position.x+v.x*c-v.y*s,y:ramp.position.y+v.x*s+v.y*c}));}
export function rampSlopeRatio(ramp:Ramp):number{return ramp.rise>0?ramp.run/ramp.rise:Infinity;}
export function rampSlopePercent(ramp:Ramp):number{return ramp.run>0?ramp.rise/ramp.run*100:Infinity;}
export function rampSlopeDegrees(ramp:Ramp):number{return Math.atan2(ramp.rise,ramp.run)*180/Math.PI;}
export function rampPlanArea(ramp:Ramp):number{return Math.max(0,ramp.run)*Math.max(0,ramp.width);}
export function rampVolume(ramp:Ramp):number{return rampPlanArea(ramp)*Math.max(0,ramp.thickness);}
export function rampRunForRise(rise:number,maxSlope=1/12):number{return rise>0&&maxSlope>0?rise/maxSlope:0;}
