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
 it('exposes a broad architectural furniture and cabinetry catalog',()=>{
  const kinds=['armchair','coffee-table','side-table','bookshelf','tv-console','vanity','bench','dining-chair','nightstand','kitchen-base','kitchen-wall','kitchen-island'] as const;
  for(const kind of kinds){const item=createFurniture(kind,{x:0,y:0},'level-1');expect(item.width).toBeGreaterThan(0);expect(item.depth).toBeGreaterThan(0);expect(item.height).toBeGreaterThan(0);}
 });
 it('copies preset construction parameters into the model instance',()=>{
  const cabinet=createFurniture('kitchen-base',{x:0,y:0},'level-1');
  expect(cabinet.parameters?.doorCount).toBe(2);expect(cabinet.parameters?.drawerCount).toBe(3);
  cabinet.parameters!.doorCount=4;
  expect(createFurniture('kitchen-base',{x:1,y:1},'level-1').parameters?.doorCount).toBe(2);
 });
});
