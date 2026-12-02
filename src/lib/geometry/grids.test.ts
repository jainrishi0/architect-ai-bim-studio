import { describe, expect, it } from 'vitest';
import { gridAxisMetrics, gridLabelPosition, isValidGridAxis } from './grids';
import type { GridAxis } from '../model/types';

const axis: GridAxis = { id: 'g1', name: 'A', bubble: 'A', start: { x: 0, y: 0 }, end: { x: 4, y: 0 } };

describe('architectural grid geometry', () => {
  it('derives length, angle and midpoint', () => {
    expect(gridAxisMetrics(axis)).toMatchObject({ length: 4, angleRadians: 0, midpoint: { x: 2, y: 0 } });
  });
  it('offsets the label consistently to the left of the axis', () => {
    expect(gridLabelPosition(axis)).toEqual({ x: 2, y: 0.18 });
    expect(gridLabelPosition({ ...axis, end: { x: 0, y: 4 } })).toEqual({ x: -0.18, y: 2 });
  });
  it('rejects empty, non-finite and degenerate axes', () => {
    expect(isValidGridAxis(axis)).toBe(true);
    expect(isValidGridAxis({ ...axis, name: '  ' })).toBe(false);
    expect(isValidGridAxis({ ...axis, end: axis.start })).toBe(false);
    expect(isValidGridAxis({ ...axis, end: { x: Infinity, y: 2 } })).toBe(false);
  });
});
