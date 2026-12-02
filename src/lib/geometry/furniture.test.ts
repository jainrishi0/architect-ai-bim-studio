import { describe, expect, it } from 'vitest';
import { createFurniture, furnitureFootprint } from './furniture';

describe('furniture presets and footprint geometry',()=>{
 it('creates correctly dimensioned king bed placements',()=>{
  const bed=createFurniture('bed',{x:2,y:3},'level-1');
  expect(bed.width).toBe(1.8);expect(bed.depth).toBe(2);
  expect(bed.position).toEqual({x:2,y:3});
 });
 it('returns a four-corner footprint centered on the placement',()=>{
  const item=createFurniture('desk',{x:0,y:0},'level-1');
  const polygon=furnitureFootprint(item);
  expect(polygon).toHaveLength(4);
  expect(Math.max(...polygon.map(p=>p.x))-Math.min(...polygon.map(p=>p.x))).toBeCloseTo(1.4);
  expect(Math.max(...polygon.map(p=>p.y))-Math.min(...polygon.map(p=>p.y))).toBeCloseTo(.7);
 });
 it('rotates the footprint by ninety degrees',()=>{
  const item=createFurniture('wardrobe',{x:1,y:1},'level-1',Math.PI/2);
  const p=furnitureFootprint(item);
  expect(Math.max(...p.map(q=>q.x))-Math.min(...p.map(q=>q.x))).toBeCloseTo(.6);
  expect(Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y))).toBeCloseTo(1.8);
 });
});
