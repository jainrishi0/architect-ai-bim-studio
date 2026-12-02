import type { LengthUnit } from './types';

const METRES_PER_UNIT: Record<LengthUnit, number> = { mm: 0.001, cm: 0.01, m: 1, ft: 0.3048, in: 0.0254 };

/** Convert a length expressed in a source unit to a target unit without rounding. */
export function convertLength(value: number, from: LengthUnit, to: LengthUnit): number {
  if (!Number.isFinite(value)) throw new Error('Length must be a finite number.');
  return value * METRES_PER_UNIT[from] / METRES_PER_UNIT[to];
}

export function formatLength(value: number, unit: LengthUnit, precision = 0): string {
  if (!Number.isFinite(value)) return '—';
  const safePrecision = Math.max(0, Math.min(6, Math.trunc(precision)));
  return `${value.toFixed(safePrecision)} ${unit}`;
}
