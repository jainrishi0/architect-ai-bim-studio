export type LengthUnit = 'mm' | 'cm' | 'm' | 'ft' | 'in';

export interface Point2D { x: number; y: number; }
export interface Wall {
  id: string;
  start: Point2D;
  end: Point2D;
  thickness: number;
  height: number;
  levelId: string;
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
    createdAt: now,
    updatedAt: now
  };
}
