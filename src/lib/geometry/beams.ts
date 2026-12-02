import type {Beam,Point2D} from '../model/types';
export function beamLength(beam:Beam):number{return Math.hypot(beam.end.x-beam.start.x,beam.end.y-beam.start.y);}
export function beamFootprint(beam:Beam):Point2D[]{
 const dx=beam.end.x-beam.start.x,dy=beam.end.y-beam.start.y,len=beamLength(beam);if(len<1e-8)return [];
 const nx=-dy/len*beam.width/2,ny=dx/len*beam.width/2;
 return [{x:beam.start.x+nx,y:beam.start.y+ny},{x:beam.end.x+nx,y:beam.end.y+ny},{x:beam.end.x-nx,y:beam.end.y-ny},{x:beam.start.x-nx,y:beam.start.y-ny}];
}
export function beamVolume(beam:Beam):number{return beamLength(beam)*Math.max(0,beam.width)*Math.max(0,beam.depth);}
