export type LengthUnit = 'mm' | 'cm' | 'm' | 'ft' | 'in';

export interface Point2D { x: number; y: number; }
export interface MaterialFinish {
  id: string;
  name: string;
  category: 'wall' | 'floor' | 'ceiling' | 'furniture' | 'other';
  manufacturer?: string;
  productCode?: string;
  finish?: string;
  colorHex: string;
  unit: 'm²' | 'm' | 'piece';
  coveragePerUnit?: number;
  wastePercent?: number;
  unitCost?: number;
  currency?: 'INR' | 'USD' | 'EUR';
  textureUrl?: string;
  supplier?: string;
  leadTimeDays?: number;
  fireRating?: string;
  vocRating?: string;
  notes?: string;
}
export interface Wall {
  id: string;
  start: Point2D;
  end: Point2D;
  thickness: number;
  height: number;
  levelId: string;
  finishId?: string;
}
export interface Opening {
  id: string;
  wallId: string;
  kind: 'door' | 'window';
  offset: number;
  width: number;
  height: number;
  sill: number;
}
export type FurnitureKind = 'sofa' | 'bed' | 'dining-table' | 'wardrobe' | 'desk' | 'armchair' | 'coffee-table' | 'side-table' | 'bookshelf' | 'tv-console' | 'vanity' | 'bench' | 'dining-chair' | 'nightstand' | 'kitchen-base' | 'kitchen-wall' | 'kitchen-island';
export interface FurnitureParameters { seatHeight?:number; backHeight?:number; armHeight?:number; topThickness?:number; legHeight?:number; panelThickness?:number; doorCount?:number; drawerCount?:number; shelfCount?:number; finishColor?:string; upholsteryColor?:string; materialNote?:string; }
export interface Furniture {
  id: string; kind: FurnitureKind; position: Point2D; rotation: number;
  width: number; depth: number; height: number; levelId: string; parameters?: FurnitureParameters;
}
export interface Room {
  id: string;
  name: string;
  polygon: Point2D[];
  area: number;
  perimeter: number;
  levelId: string;
}
export interface Level { id: string; name: string; elevation: number; }
export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  units: LengthUnit;
  levels: Level[];
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: Furniture[];
  finishes: MaterialFinish[];
  createdAt: string;
  updatedAt: string;
}

export function createEmptyProject(name = 'Untitled project'): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    name,
    units: 'mm',
    levels: [{ id: crypto.randomUUID(), name: 'Ground Floor', elevation: 0 }],
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    finishes: [],
    createdAt: now,
    updatedAt: now
  };
}
