import {describe,it,expect} from 'vitest';
import type {Railing} from '../model/types';
import {railingApproxVolume,railingFootprint,railingLength,railingPostCount} from './railings';
const r:Railing={id:'RL1',start:{x:0,y:0},end:{x:4,y:0},height:1,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:'L'};
describe('railing geometry',()=>{it('calculates rail run, footprint and post quantity',()=>{expect(railingLength(r)).toBe(4);expect(railingFootprint(r)).toEqual([{x:0,y:.025},{x:4,y:.025},{x:4,y:-.025},{x:0,y:-.025}]);expect(railingPostCount(r)).toBe(5);expect(railingApproxVolume(r)).toBeCloseTo(.0125);});});
