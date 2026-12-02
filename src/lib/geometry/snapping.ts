import type {Point2D,Wall} from '../model/types';
import {projectPointToSegment} from './measure';
import {distance} from './measure';

/** Snap to the closest active-storey wall endpoint or centreline within a world-space tolerance. */
export function snapToWallGeometry(point:Point2D,walls:Wall[],tolerance=.12):Point2D|null {
 if(!Number.isFinite(tolerance)||tolerance<0)return null;
 let best:Point2D|null=null,bestDistance=tolerance;
 for(const wall of walls){
  for(const endpoint of [wall.start,wall.end]){
   const d=distance(point,endpoint);if(d<bestDistance){best={...endpoint};bestDistance=d;}
  }
  const projected=projectPointToSegment(point,wall.start,wall.end),d=distance(point,projected);
  if(d<bestDistance){best=projected;bestDistance=d;}
 }
 return best;
}
