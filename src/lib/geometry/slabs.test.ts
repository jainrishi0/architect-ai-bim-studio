import {describe,expect,it} from 'vitest';
import {polygonArea,slabNetArea,slabVolume} from './slabs';
import type {FloorSlab} from '../model/types';
describe('floor slab quantities',()=>{
 it('calculates polygon area independent of winding',()=>{
  const square=[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}];
  expect(polygonArea(square)).toBe(12);expect(polygonArea([...square].reverse())).toBe(12);
 });
 it('subtracts stairwell voids from slab area and volume',()=>{const slab:FloorSlab={id:'v',name:'voided',polygon:[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}],holes:[[{x:1,y:1},{x:3,y:1},{x:3,y:2},{x:1,y:2}]],thickness:.2,levelId:'L'};expect(slabNetArea(slab)).toBe(18);expect(slabVolume(slab)).toBeCloseTo(3.6);});
 it('calculates slab volume and safely rejects invalid polygons',()=>{
  const slab:FloorSlab={id:'s',name:'Floor',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],thickness:.15,levelId:'L'};
  expect(slabVolume(slab)).toBeCloseTo(1.8);expect(polygonArea([{x:0,y:0},{x:NaN,y:1},{x:2,y:2}])).toBe(0);
 });
});
