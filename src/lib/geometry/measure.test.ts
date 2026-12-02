import { describe, expect, it } from 'vitest';
import { angleBetween, distance, midpoint, projectPointToSegment, snapPoint } from './measure';

describe('geometry primitives', () => {
  it('measures Euclidean distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
  it('returns the midpoint', () => {
    expect(midpoint({ x: 2, y: 4 }, { x: 8, y: 10 })).toEqual({ x: 5, y: 7 });
  });
  it('normalizes angle to a positive full-turn range', () => {
    expect(angleBetween({ x: 0, y: 0 }, { x: 0, y: -1 })).toBeCloseTo(Math.PI * 1.5);
  });
  it('projects and clamps to a segment', () => {
    expect(projectPointToSegment({ x: 8, y: 3 }, { x: 0, y: 0 }, { x: 5, y: 0 })).toEqual({ x: 5, y: 0 });
  });
  it('snaps to a grid', () => {
    expect(snapPoint({ x: 14, y: 26 }, 10)).toEqual({ x: 10, y: 30 });
  });
  it('rejects invalid grid sizes', () => {
    expect(() => snapPoint({ x: 1, y: 1 }, 0)).toThrow();
  });
});
