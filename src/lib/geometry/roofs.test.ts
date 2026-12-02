import {describe,it,expect} from 'vitest';
import type {Roof} from '../model/types';
import {roofElevationAt,roofPitchRatio,roofPlanArea,roofSlopedArea,roofVolume} from './roofs';
const r:Roof={id:'RF1',name:'Lean-to',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],thickness:.15,pitchDegrees:30,slopeDirection:0,levelId:'L',elevationOffset:3};
describe('single-plane roof quantities',()=>{it('calculates plan/slope area, volume and rise direction',()=>{expect(roofPlanArea(r)).toBe(12);expect(roofSlopedArea(r)).toBeCloseTo(12/Math.cos(Math.PI/6));expect(roofVolume(r)).toBeCloseTo(12/Math.cos(Math.PI/6)*.15);expect(roofPitchRatio(r)).toBeCloseTo(1/Math.tan(Math.PI/6));expect(roofElevationAt(r,{x:0,y:1})).toBe(3);expect(roofElevationAt(r,{x:4,y:1})).toBeCloseTo(3+4*Math.tan(Math.PI/6));});});
