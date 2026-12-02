import {describe,it,expect} from 'vitest';
import type {Stair} from '../model/types';
import {stairApproxVolume,stairFootprint,stairPlanArea,stairRiserHeight,stairSlopeDegrees,stairTreadDepth} from './stairs';
const stair:Stair={id:'ST1',position:{x:1,y:2},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:'L'};
describe('parametric straight stair geometry',()=>{it('derives tread/riser dimensions and stair slope',()=>{expect(stairTreadDepth(stair)).toBeCloseTo(.1875);expect(stairRiserHeight(stair)).toBeCloseTo(.175);expect(stairSlopeDegrees(stair)).toBeCloseTo(43.025);});it('calculates plan footprint and approximate triangular volume',()=>{expect(stairFootprint(stair)).toEqual([{x:1,y:2},{x:4,y:2},{x:4,y:3.2},{x:1,y:3.2}]);expect(stairPlanArea(stair)).toBeCloseTo(3.6);expect(stairApproxVolume(stair)).toBeCloseTo(5.04);});});
