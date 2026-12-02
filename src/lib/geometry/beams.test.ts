import {describe,it,expect} from 'vitest';
import type {Beam} from '../model/types';
import {beamFootprint,beamLength,beamVolume} from './beams';
const b:Beam={id:'B1',start:{x:0,y:0},end:{x:4,y:0},width:.2,depth:.4,levelId:'L',elevationOffset:2.6};
describe('beam geometry',()=>{it('creates a perpendicular plan footprint and volume',()=>{expect(beamLength(b)).toBe(4);expect(beamFootprint(b)).toEqual([{x:0,y:.1},{x:4,y:.1},{x:4,y:-.1},{x:0,y:-.1}]);expect(beamVolume(b)).toBeCloseTo(.32);});it('returns no footprint for degenerate spans',()=>{expect(beamFootprint({...b,end:b.start})).toEqual([]);});});
