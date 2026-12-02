import {describe,it,expect} from 'vitest';
import type {Ramp} from '../model/types';
import {rampFootprint,rampRunForRise,rampSlopePercent,rampSlopeRatio,rampVolume} from './ramps';
const r:Ramp={id:'R1',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:'L'};
describe('accessible ramp geometry',()=>{it('calculates 1:12 slope and a rotated footprint',()=>{expect(rampSlopeRatio(r)).toBe(12);expect(rampSlopePercent(r)).toBeCloseTo(8.3333,3);expect(rampRunForRise(.25)).toBe(3);expect(rampFootprint(r)).toEqual([{x:0,y:0},{x:3,y:0},{x:3,y:1.2},{x:0,y:1.2}]);expect(rampVolume(r)).toBeCloseTo(.54);});});
