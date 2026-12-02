import { describe, expect, it } from 'vitest';
import { dimensionLinePoints, measuredDimension } from './dimensions';

describe('dimension helpers', () => {
  it('measures horizontal, vertical and diagonal spans', () => {
    expect(measuredDimension({ start: { x: 0, y: 0 }, end: { x: 3, y: 4 } })).toBe(5);
  });
  it('offsets dimension line perpendicular to the source segment', () => {
    const line = dimensionLinePoints({ start: { x: 0, y: 0 }, end: { x: 4, y: 0 }, offset: 2 });
    expect(line.start).toEqual({ x: 0, y: 2 });
    expect(line.end).toEqual({ x: 4, y: 2 });
  });
  it('handles a zero-length dimension without NaN', () => {
    const line = dimensionLinePoints({ start: { x: 1, y: 1 }, end: { x: 1, y: 1 }, offset: 5 });
    expect(line.start).toEqual(line.end);
  });
});
