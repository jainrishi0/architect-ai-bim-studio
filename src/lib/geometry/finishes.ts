import type { MaterialFinish, Opening, Wall } from '../model/types';

export interface FinishTakeoffRow {
  finish: MaterialFinish;
  elementCount: number;
  netArea: number;
  orderQuantity: number;
  unit: MaterialFinish['unit'];
  estimatedCost: number | null;
}

/** Net painted/clad area on both wall faces; door/window voids are deducted once per face. */
export function wallFinishArea(wall: Wall, openings: Opening[]): number {
  const length = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
  const grossOneFace = length * Math.max(0, wall.height);
  const voidArea = openings
    .filter((opening) => opening.wallId === wall.id)
    .reduce((sum, opening) => sum + Math.max(0, opening.width) * Math.max(0, opening.height), 0);
  return Math.max(0, grossOneFace - voidArea) * 2;
}

/** Groups assigned wall finishes and converts net area to purchasable coverage units. */
export function buildWallFinishTakeoff(walls: Wall[], openings: Opening[], finishes: MaterialFinish[]): FinishTakeoffRow[] {
  const finishById = new Map(finishes.map((finish) => [finish.id, finish]));
  const grouped = new Map<string, { finish: MaterialFinish; count: number; area: number }>();
  for (const wall of walls) {
    if (!wall.finishId) continue;
    const finish = finishById.get(wall.finishId);
    if (!finish || finish.category !== 'wall') continue;
    const current = grouped.get(finish.id) ?? { finish, count: 0, area: 0 };
    current.count += 1;
    current.area += wallFinishArea(wall, openings);
    grouped.set(finish.id, current);
  }
  return [...grouped.values()].map(({ finish, count, area }) => {
    const withWaste = area * (1 + Math.max(0, finish.wastePercent ?? 0) / 100);
    const orderQuantity = finish.unit === 'm²' ? withWaste : finish.coveragePerUnit && finish.coveragePerUnit > 0 ? Math.ceil(withWaste / finish.coveragePerUnit) : withWaste;
    return { finish, elementCount: count, netArea: area, orderQuantity, unit: finish.unit, estimatedCost: finish.unitCost == null ? null : orderQuantity * finish.unitCost };
  }).sort((a, b) => a.finish.name.localeCompare(b.finish.name));
}
