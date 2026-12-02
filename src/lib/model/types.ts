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
export interface BIMProperty { name: string; value: string | number | boolean; unit?: string; }
export interface ConstructionLayer {
  id: string; name: string; material: string; thickness: number;
  function: 'structure' | 'substrate' | 'insulation' | 'membrane' | 'finish' | 'other';
  finishId?: string; priority?: number;
}
export interface WallAssembly {
  id: string; name: string; category: 'wall' | 'floor' | 'roof' | 'ceiling';
  layers: ConstructionLayer[]; description?: string;
}
export interface GridAxis { id: string; name: string; start: Point2D; end: Point2D; bubble?: string; }
export interface Dimension {
  id: string; start: Point2D; end: Point2D; offset: number;
  levelId: string; type: 'linear' | 'aligned'; precision?: number; prefix?: string; suffix?: string;
}
export interface Annotation { id: string; text: string; position: Point2D; levelId: string; kind: 'text' | 'tag' | 'callout'; targetId?: string; }
export interface DrawingSheet { id: string; name: string; number: string; paper: 'A0'|'A1'|'A2'|'A3'|'A4'|'custom'; scale: string; viewIds: string[]; }
export interface Wall {
  id: string;
  start: Point2D;
  end: Point2D;
  thickness: number;
  height: number;
  levelId: string;
  finishId?: string;
  assemblyId?: string;
  classification?: string;
  properties?: BIMProperty[];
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
export interface Roof {
  id:string; name:string; polygon:Point2D[]; thickness:number; pitchDegrees:number; slopeDirection:number; levelId:string; elevationOffset:number; finishId?:string; properties?:BIMProperty[];
  /** Roof surface generator; omitted values retain legacy single-plane behaviour. */
  form?: 'single-plane' | 'gable' | 'hip';
  ridgeAxis?: 'x' | 'y';
  overhang?: number;
}
export interface Railing {
  id:string; start:Point2D; end:Point2D; height:number; profileWidth:number; postSpacing:number; baseOffset:number; levelId:string; finishId?:string; properties?:BIMProperty[];
}
export interface Ramp {
  id:string; position:Point2D; width:number; run:number; rise:number; thickness:number; rotation:number; levelId:string; finishId?:string; properties?:BIMProperty[];
}
export interface StairFlightPath {
  id:string; path:Point2D[]; width:number; rise:number; risers:number;
}
export interface StairLanding {
  afterFlightId:string; depth:number; width?:number;
}
export interface Stair {
  id:string; position:Point2D; width:number; run:number; rise:number; risers:number; rotation:number; levelId:string;
  /** Optional ordered path-based flights for switchback, dog-leg and sampled curved stair assemblies. */
  flights?:StairFlightPath[];
  /** Intermediate horizontal landings between path-based flights. */
  landings?:StairLanding[];
  finishId?:string; properties?:BIMProperty[];
}
export interface Beam {
  id:string; start:Point2D; end:Point2D; width:number; depth:number; levelId:string; elevationOffset:number; finishId?:string; properties?:BIMProperty[];
}
export interface Column {
  id:string; position:Point2D; shape:'rectangular'|'circular'; width:number; depth:number; height:number; rotation:number; levelId:string; finishId?:string; properties?:BIMProperty[];
}
export interface FloorSlab {
  id: string;
  name: string;
  polygon: Point2D[];
  /** Optional polygon voids, e.g. stairwell/open-to-below cut-outs. */
  holes?: Point2D[][];
  thickness: number;
  levelId: string;
  finishId?: string;
  assemblyId?: string;
  properties?: BIMProperty[];
}
export type MEPSystemType = 'hvac' | 'plumbing' | 'electrical' | 'fire-protection' | 'lighting' | 'data';
export type MEPDeviceKind = 'ahu' | 'vav' | 'diffuser' | 'return-grille' | 'plumbing-fixture' | 'sprinkler' | 'light' | 'electrical-panel' | 'socket' | 'sensor' | 'fan' | 'pump';
export type MEPRunKind = 'duct' | 'pipe' | 'conduit' | 'cable-tray';
export interface MEPDevice {
  id:string; name:string; kind:MEPDeviceKind; system:MEPSystemType;
  position:Point2D; width:number; depth:number; height:number; elevation:number; rotation:number;
  levelId:string; flowRate?:number; electricalLoad?:number; properties?:BIMProperty[];
}
export interface MEPRun {
  id:string; name:string; kind:MEPRunKind; system:MEPSystemType;
  start:Point2D; end:Point2D; width:number; height:number; diameter?:number;
  elevation:number; insulationThickness?:number; levelId:string; properties?:BIMProperty[];
}

export interface Room {
  id: string;
  name: string;
  polygon: Point2D[];
  area: number;
  perimeter: number;
  levelId: string;
  floorFinishId?: string;
  ceilingFinishId?: string;
  wallFinishId?: string;
  properties?: BIMProperty[];
}
export interface Level { id: string; name: string; elevation: number; height?: number; }

export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  units: LengthUnit;
  levels: Level[];
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  slabs?: FloorSlab[];
  columns?: Column[];
  beams?: Beam[];
  stairs?: Stair[];
  ramps?: Ramp[];
  railings?: Railing[];
  roofs?: Roof[];
  mepDevices?: MEPDevice[];
  mepRuns?: MEPRun[];
  furniture: Furniture[];
  finishes: MaterialFinish[];
  /** Optional additions preserve compatibility with projects created before BIM data was introduced. */
  wallAssemblies?: WallAssembly[];
  grids?: GridAxis[];
  dimensions?: Dimension[];
  annotations?: Annotation[];
  sheets?: DrawingSheet[];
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
    slabs: [], columns:[], beams:[], stairs:[], ramps:[], railings:[], roofs:[],
    furniture: [],
    finishes: [],
    wallAssemblies: [], grids: [], dimensions: [], annotations: [], sheets: [],
    createdAt: now,
    updatedAt: now
  };
}
