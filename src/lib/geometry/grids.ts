import type { GridAxis, Point2D } from '../model/types';
import { distance, midpoint } from './measure';

export interface GridAxisMetrics {
  length: number;
  angleRadians: number;
  midpoint: Point2D;
  labelPosition: Point2D;
}

/** Derives stable label placement from axis geometry; the label is offset to its left. */
export function gridAxisMetrics(axis: GridAxis, labelOffset = 0.18): GridAxisMetrics {
  const dx = axis.end.x - axis.start.x;
  const dy = axis.end.y - axis.start.y;
  const length = distance(axis.start, axis.end);
  const safeOffset = Number.isFinite(labelOffset) ? labelOffset : 0;
  const center = midpoint(axis.start, axis.end);
  const normalLength = length || 1;
  return {
    length,
    angleRadians: Math.atan2(dy, dx),
    midpoint: center,
    labelPosition: {
      x: center.x - dy / normalLength * safeOffset,
      y: center.y + dx / normalLength * safeOffset
    }
  };
}

export function gridLabelPosition(axis: GridAxis): Point2D {
  return gridAxisMetrics(axis).labelPosition;
}

/** A grid axis must have a stable name and a meaningful non-zero segment. */
export function isValidGridAxis(axis: GridAxis): boolean {
  return Boolean(axis.id && axis.name.trim()) &&
    [axis.start.x, axis.start.y, axis.end.x, axis.end.y].every(Number.isFinite) &&
    distance(axis.start, axis.end) > 1e-6;
}
