import type { Dimension, Point2D } from '../model/types';

export function measuredDimension(dimension: Pick<Dimension, 'start' | 'end'>): number {
  return Math.hypot(dimension.end.x - dimension.start.x, dimension.end.y - dimension.start.y);
}

/** Offset a dimension line perpendicular to its measured segment. */
export function dimensionLinePoints(dimension: Pick<Dimension, 'start' | 'end' | 'offset'>): { start: Point2D; end: Point2D } {
  const dx = dimension.end.x - dimension.start.x;
  const dy = dimension.end.y - dimension.start.y;
  const length = Math.hypot(dx, dy);
  if (length <= Number.EPSILON) return { start: { ...dimension.start }, end: { ...dimension.end } };
  const nx = -dy / length * dimension.offset;
  const ny = dx / length * dimension.offset;
  return { start: { x: dimension.start.x + nx, y: dimension.start.y + ny }, end: { x: dimension.end.x + nx, y: dimension.end.y + ny } };
}
