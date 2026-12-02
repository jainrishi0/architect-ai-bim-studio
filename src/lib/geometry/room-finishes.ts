import type { MaterialFinish, Room } from '../model/types';
import type { FinishTakeoffRow } from './finishes';

/** Area-based floor/ceiling finish schedule; surfaces with unknown price remain explicitly unpriced. */
export function buildRoomFinishTakeoff(rooms: Room[], finishes: MaterialFinish[], surface: 'floor' | 'ceiling'): FinishTakeoffRow[] {
  const finishById = new Map(finishes.map((finish) => [finish.id, finish]));
  const grouped = new Map<string, { finish: MaterialFinish; count: number; area: number }>();
  for (const room of rooms) {
    const id = surface === 'floor' ? room.floorFinishId : room.ceilingFinishId;
    if (!id) continue;
    const finish = finishById.get(id);
    if (!finish || finish.category !== surface) continue;
    const row = grouped.get(id) ?? { finish, count: 0, area: 0 };
    row.count += 1;
    row.area += Math.max(0, room.area);
    grouped.set(id, row);
  }
  return [...grouped.values()].map(({ finish, count, area }) => {
    const quantityWithWaste = area * (1 + Math.max(0, finish.wastePercent ?? 0) / 100);
    const orderQuantity = finish.unit === 'm²' ? quantityWithWaste : finish.coveragePerUnit && finish.coveragePerUnit > 0 ? Math.ceil(quantityWithWaste / finish.coveragePerUnit) : quantityWithWaste;
    return { finish, elementCount: count, netArea: area, orderQuantity, unit: finish.unit, estimatedCost: finish.unitCost == null ? null : orderQuantity * finish.unitCost };
  }).sort((a, b) => a.finish.name.localeCompare(b.finish.name));
}
