import { describe, expect, it } from 'vitest';
import { buildWallFinishTakeoff, wallFinishArea } from './finishes';
import type { MaterialFinish, Opening, Wall } from '../model/types';

const wall: Wall = { id: 'w1', start: { x: 0, y: 0 }, end: { x: 4, y: 0 }, thickness: 0.15, height: 3, levelId: 'L1', finishId: 'paint' };
const door: Opening = { id: 'd1', wallId: 'w1', kind: 'door', offset: 1, width: 0.9, height: 2.1, sill: 0 };
const paint: MaterialFinish = { id: 'paint', name: 'Warm white paint', category: 'wall', colorHex: '#eee8dc', unit: 'm²', wastePercent: 10 };

describe('wall finish takeoff', () => {
  it('deducts opening area from both wall faces', () => {
    expect(wallFinishArea(wall, [door])).toBeCloseTo((12 - 1.89) * 2);
  });
  it('does not return negative area when openings exceed the wall face', () => {
    expect(wallFinishArea({ ...wall, height: 1 }, [{ ...door, width: 5, height: 4 }])).toBe(0);
  });
  it('groups assigned finishes and applies specified waste', () => {
    const rows = buildWallFinishTakeoff([wall, { ...wall, id: 'w2' }], [door], [paint]);
    expect(rows).toHaveLength(1);
    expect(rows[0].elementCount).toBe(2);
    expect(rows[0].netArea).toBeCloseTo((12 - 1.89) * 2 + 24);
    expect(rows[0].orderQuantity).toBeCloseTo(rows[0].netArea * 1.1);
  });
  it('rounds coverage-based product orders up to whole units', () => {
    const tile: MaterialFinish = { ...paint, id: 'tile', name: 'Wall tile', unit: 'piece', coveragePerUnit: 0.5, wastePercent: 5 };
    const row = buildWallFinishTakeoff([{...wall,finishId:'tile'}], [], [tile])[0];
    expect(row.orderQuantity).toBe(Math.ceil(24 * 1.05 / 0.5));
  });
  it('estimates material cost from rounded procurement quantity',()=>{
    const tile:MaterialFinish={...paint,id:'priced',unit:'piece',coveragePerUnit:1.5,unitCost:1250,wastePercent:0};
    const row=buildWallFinishTakeoff([{...wall,finishId:'priced'}],[],[tile])[0];
    expect(row.orderQuantity).toBe(16);expect(row.estimatedCost).toBe(20000);
  });
  it('leaves estimated cost unknown when no price is supplied',()=>{
    expect(buildWallFinishTakeoff([wall],[],[paint])[0].estimatedCost).toBeNull();
  });
});
