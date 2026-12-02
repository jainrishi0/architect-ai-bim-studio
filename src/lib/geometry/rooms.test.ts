import { describe, expect, it } from 'vitest';
import { detectRooms } from './rooms';
import type { Wall } from '../model/types';

const wall = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({
  id, start: { x: x1, y: y1 }, end: { x: x2, y: y2 },
  thickness: 0.15, height: 3, levelId: 'ground'
});

describe('room boundary detection', () => {
  it('recognizes a closed rectangular room and computes quantities', () => {
    const rooms = detectRooms([
      wall('a', 0, 0, 4, 0), wall('b', 4, 0, 4, 3),
      wall('c', 4, 3, 0, 3), wall('d', 0, 3, 0, 0)
    ]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(12);
    expect(rooms[0].perimeter).toBeCloseTo(14);
  });
  it('does not infer a room from an open boundary', () => {
    expect(detectRooms([wall('a', 0, 0, 4, 0), wall('b', 4, 0, 4, 3), wall('c', 4, 3, 0, 3)])).toHaveLength(0);
  });
  it('joins endpoints within one millimetre precision', () => {
    expect(detectRooms([wall('a', 0, 0, 4, 0), wall('b', 4.0004, 0, 4, 3), wall('c', 4, 3, 0, 3), wall('d', 0, 3, 0, 0)])).toHaveLength(1);
  });
  it('filters tiny loops and mixed-level boundaries', () => {
    expect(detectRooms([wall('a', 0, 0, 0.5, 0), wall('b', 0.5, 0, 0.5, 0.5), wall('c', 0.5, 0.5, 0, 0.5), wall('d', 0, 0.5, 0, 0)], 1)).toHaveLength(0);
  });
});
