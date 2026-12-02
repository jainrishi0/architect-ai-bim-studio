import {describe,it,expect} from 'vitest';
import type {Stair} from '../model/types';
import {stairApproxVolume,stairFootprint,stairPlanArea,stairRiserHeight,stairSlopeDegrees,stairTreadDepth} from './stairs';
import {buildStairAssemblyGeometry,createCurvedStair,createSwitchbackStair} from './stair-layouts';
const stair:Stair={id:'ST1',position:{x:1,y:2},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:'L'};
describe('parametric straight stair geometry',()=>{it('derives tread/riser dimensions and stair slope',()=>{expect(stairTreadDepth(stair)).toBeCloseTo(.1875);expect(stairRiserHeight(stair)).toBeCloseTo(.175);expect(stairSlopeDegrees(stair)).toBeCloseTo(43.025);});it('calculates plan footprint and approximate triangular volume',()=>{expect(stairFootprint(stair)).toEqual([{x:1,y:2},{x:4,y:2},{x:4,y:3.2},{x:1,y:3.2}]);expect(stairPlanArea(stair)).toBeCloseTo(3.6);expect(stairApproxVolume(stair)).toBeCloseTo(5.04);});});

describe('switchback and curved stair assemblies',()=>{
 it('creates two flights connected by a full-width landing',()=>{
  const assembly=createSwitchbackStair(stair,.9,.12),geometry=buildStairAssemblyGeometry(assembly);
  expect(assembly.flights).toHaveLength(2);
  expect(assembly.landings).toHaveLength(1);
  expect(geometry.totalRise).toBeCloseTo(stair.rise);
  expect(geometry.flights.reduce((sum,flight)=>sum+flight.risers,0)).toBe(stair.risers);
  expect(geometry.landings[0].polygon).toHaveLength(4);
 });
 it('creates a sampled curved flight with consistent total rise',()=>{
  const assembly=createCurvedStair(stair,1.5,Math.PI,36),geometry=buildStairAssemblyGeometry(assembly);
  expect(assembly.flights?.[0].path).toHaveLength(37);
  expect(geometry.flights[0].treads).toHaveLength(stair.risers);
  expect(geometry.totalRise).toBeCloseTo(stair.rise);
 });
 it('rejects impossible switchback and curved stair inputs',()=>{
  expect(()=>createSwitchbackStair({...stair,risers:1})).toThrow();
  expect(()=>createCurvedStair(stair,0)).toThrow();
 });
});
