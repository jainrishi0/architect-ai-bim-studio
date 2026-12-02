import type { Point2D } from '../model/types';

export type FurnitureKind = 'sofa' | 'bed' | 'dining-table' | 'wardrobe' | 'desk';
export interface FurnitureSpec {
  kind: FurnitureKind;
  name: string;
  width: number;
  depth: number;
  height: number;
  seatHeight?: number;
}
export const FURNITURE_CATALOG: Record<FurnitureKind, FurnitureSpec> = {
  sofa: { kind:'sofa', name:'3-seat sofa', width:2.1, depth:0.9, height:0.82, seatHeight:0.44 },
  bed: { kind:'bed', name:'King bed', width:1.8, depth:2.0, height:0.55 },
  'dining-table': { kind:'dining-table', name:'Dining table · 6', width:1.8, depth:0.9, height:0.76 },
  wardrobe: { kind:'wardrobe', name:'Wardrobe', width:1.8, depth:0.6, height:2.4 },
  desk: { kind:'desk', name:'Work desk', width:1.4, depth:0.7, height:0.75 }
};
export interface FurniturePlacement {
  id: string;
  kind: FurnitureKind;
  position: Point2D;
  rotation: number;
  width: number;
  depth: number;
  height: number;
  levelId: string;
}
export function createFurniture(kind: FurnitureKind, position: Point2D, levelId: string, rotation = 0): FurniturePlacement {
  const spec = FURNITURE_CATALOG[kind];
  if (!spec) throw new Error('Unsupported furniture type');
  return { id: crypto.randomUUID(), kind, position: { ...position }, rotation, width: spec.width, depth: spec.depth, height: spec.height, levelId };
}
/** Returns the rotated plan footprint, suitable for hit testing, labels and collision checks. */
export function furnitureFootprint(item: FurniturePlacement): Point2D[] {
  const c=Math.cos(item.rotation), s=Math.sin(item.rotation), hw=item.width/2, hd=item.depth/2;
  return [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,z])=>({
    x:item.position.x+x*c-z*s,
    y:item.position.y+x*s+z*c
  }));
}
