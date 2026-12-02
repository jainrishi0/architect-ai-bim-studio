export type CabinetConfiguration = 'base' | 'wall' | 'tall' | 'wardrobe' | 'vanity';
export type CabinetPartCategory = 'carcass' | 'back' | 'shelf' | 'door' | 'drawer-front' | 'drawer-box' | 'toe-kick';
export type CabinetMaterialRole = 'carcass' | 'back' | 'front' | 'interior';

export interface CabinetSpec {
  id: string;
  name: string;
  configuration: CabinetConfiguration;
  width: number;
  depth: number;
  height: number;
  panelThickness: number;
  backThickness: number;
  toeKickHeight: number;
  shelfCount: number;
  doorCount: number;
  drawerCount: number;
  reveal: number;
  drawerClearance: number;
  includeBack: boolean;
}

export interface CabinetPart {
  id: string;
  name: string;
  category: CabinetPartCategory;
  materialRole: CabinetMaterialRole;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  faceArea: number;
}

export interface CabinetHardwareItem {
  kind: 'hinge' | 'drawer-runner-pair' | 'handle' | 'shelf-pin';
  quantity: number;
  note: string;
}

export interface CabinetAssembly {
  cabinetId: string;
  parts: CabinetPart[];
  hardware: CabinetHardwareItem[];
  carcassFaceArea: number;
  frontFaceArea: number;
  totalPanelVolume: number;
}

function assertSpec(spec: CabinetSpec): void {
  const dimensions = [spec.width, spec.depth, spec.height, spec.panelThickness, spec.backThickness,
    spec.toeKickHeight, spec.reveal, spec.drawerClearance];
  if (!dimensions.every(Number.isFinite) || dimensions.some((value) => value < 0) ||
      spec.width <= 0 || spec.depth <= 0 || spec.height <= 0 ||
      spec.panelThickness <= 0 || spec.backThickness <= 0 ||
      spec.panelThickness * 2 >= spec.width || spec.panelThickness * 2 >= spec.depth ||
      spec.panelThickness * 2 >= spec.height || spec.toeKickHeight >= spec.height) {
    throw new Error('Cabinet dimensions and panel build-ups are invalid.');
  }
  for (const [label, value] of [['shelfCount', spec.shelfCount], ['doorCount', spec.doorCount], ['drawerCount', spec.drawerCount]] as const) {
    if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error(label + ' must be an integer between 0 and 100.');
  }
  if (spec.reveal * 2 >= spec.width / Math.max(1, spec.doorCount) ||
      spec.drawerClearance * 2 >= spec.width) throw new Error('Front reveal or drawer clearance is too large.');
}

function panel(id: string, name: string, category: CabinetPartCategory, materialRole: CabinetMaterialRole,
  x: number, y: number, z: number, width: number, depth: number, height: number): CabinetPart {
  return { id, name, category, materialRole, x, y, z, width, depth, height,
    faceArea: 2 * (width * depth + width * height + depth * height) };
}

/**
 * Builds a deterministic cut-list and hardware schedule for a rectangular cabinet.
 * Coordinates are local to the cabinet: X=width, Y=depth (front at zero), Z=height.
 * This is a fabrication layout foundation, not a CNC nesting or joinery certification engine.
 */
export function buildCabinetAssembly(spec: CabinetSpec): CabinetAssembly {
  assertSpec(spec);
  const t = spec.panelThickness;
  const toe = spec.toeKickHeight;
  const bodyHeight = spec.height - toe;
  const innerWidth = spec.width - 2 * t;
  const innerDepth = spec.depth - spec.backThickness;
  const innerHeight = bodyHeight - 2 * t;
  if (innerDepth <= 0 || innerHeight <= 0) throw new Error('Cabinet leaves no usable internal volume.');

  const parts: CabinetPart[] = [];
  const add = (name: string, category: CabinetPartCategory, role: CabinetMaterialRole,
    x: number, y: number, z: number, width: number, depth: number, height: number) => {
    parts.push(panel(spec.id + '-' + String(parts.length + 1), name, category, role, x, y, z, width, depth, height));
  };

  add('Left side', 'carcass', 'carcass', 0, 0, toe, t, spec.depth, bodyHeight);
  add('Right side', 'carcass', 'carcass', spec.width - t, 0, toe, t, spec.depth, bodyHeight);
  add('Bottom panel', 'carcass', 'carcass', t, 0, toe, innerWidth, innerDepth, t);
  add('Top panel', 'carcass', 'carcass', t, 0, spec.height - t, innerWidth, innerDepth, t);
  if (spec.includeBack) add('Back panel', 'back', 'back', 0, spec.depth - spec.backThickness, toe,
    spec.width, spec.backThickness, bodyHeight);

  if (toe > 0) {
    add('Toe-kick rail · front', 'toe-kick', 'interior', t, 0, 0, innerWidth, t, toe);
    add('Toe-kick rail · rear', 'toe-kick', 'interior', t, spec.depth - t, 0, innerWidth, t, toe);
  }

  const shelfWidth = innerWidth - 2 * spec.drawerClearance;
  for (let index = 0; index < spec.shelfCount; index++) {
    const z = toe + t + (innerHeight * (index + 1)) / (spec.shelfCount + 1) - t / 2;
    add('Adjustable shelf ' + (index + 1), 'shelf', 'interior', t + spec.drawerClearance,
      0, z, shelfWidth, innerDepth, t);
  }

  const hardware: CabinetHardwareItem[] = [];
  if (spec.shelfCount > 0) hardware.push({ kind: 'shelf-pin', quantity: spec.shelfCount * 4, note: 'Four support pins per adjustable shelf.' });

  let drawerStackHeight = 0;
  if (spec.drawerCount > 0) {
    drawerStackHeight = Math.min(innerHeight * 0.62, Math.max(spec.drawerCount * 0.12, innerHeight * 0.28));
    const drawerFrontHeight = (drawerStackHeight - spec.reveal * (spec.drawerCount - 1)) / spec.drawerCount;
    const boxHeight = Math.max(t * 2, drawerFrontHeight - 2 * spec.reveal);
    for (let index = 0; index < spec.drawerCount; index++) {
      const z = toe + t + index * (drawerFrontHeight + spec.reveal);
      add('Drawer front ' + (index + 1), 'drawer-front', 'front', 0, -t, z,
        spec.width, t, drawerFrontHeight);
      const boxWidth = innerWidth - 2 * spec.drawerClearance;
      const boxDepth = Math.max(t * 2, innerDepth - 0.08);
      add('Drawer left side ' + (index + 1), 'drawer-box', 'interior', t + spec.drawerClearance,
        0.04, z + t, t, boxDepth, boxHeight);
      add('Drawer right side ' + (index + 1), 'drawer-box', 'interior',
        spec.width - 2 * t - spec.drawerClearance, 0.04, z + t, t, boxDepth, boxHeight);
      add('Drawer bottom ' + (index + 1), 'drawer-box', 'interior', t + spec.drawerClearance,
        0.04, z + t, boxWidth, t, t);
      add('Drawer rear ' + (index + 1), 'drawer-box', 'interior', t + spec.drawerClearance,
        innerDepth - t, z + t, boxWidth, t, boxHeight);
    }
    hardware.push({ kind: 'drawer-runner-pair', quantity: spec.drawerCount, note: 'One matched runner pair per drawer.' });
    hardware.push({ kind: 'handle', quantity: spec.drawerCount, note: 'One pull per drawer front.' });
  }

  const doorZoneHeight = Math.max(0, innerHeight - drawerStackHeight);
  if (spec.doorCount > 0 && doorZoneHeight > 0) {
    const doorWidth = (spec.width - spec.reveal * (spec.doorCount + 1)) / spec.doorCount;
    for (let index = 0; index < spec.doorCount; index++) {
      const x = spec.reveal + index * (doorWidth + spec.reveal);
      const z = toe + t + drawerStackHeight;
      add('Door leaf ' + (index + 1), 'door', 'front', x, -t, z,
        doorWidth, t, doorZoneHeight - spec.reveal);
    }
    const hingesPerDoor = doorZoneHeight > 1.2 ? 3 : 2;
    hardware.push({ kind: 'hinge', quantity: spec.doorCount * hingesPerDoor,
      note: hingesPerDoor + ' hinges per door leaf; verify against door weight and hardware supplier.' });
    hardware.push({ kind: 'handle', quantity: spec.doorCount, note: 'One pull per door leaf.' });
  }

  return {
    cabinetId: spec.id,
    parts,
    hardware,
    carcassFaceArea: parts.filter((part) => part.materialRole === 'carcass' || part.materialRole === 'back' || part.materialRole === 'interior').reduce((sum, part) => sum + part.faceArea, 0),
    frontFaceArea: parts.filter((part) => part.materialRole === 'front').reduce((sum, part) => sum + part.width * part.height, 0),
    totalPanelVolume: parts.reduce((sum, part) => sum + part.width * part.depth * part.height, 0)
  };
}

/** A conservative starter specification for a furniture item already present in the BIM model. */
export function cabinetSpecFromFurniture(item: {
  id: string; kind: string; width: number; depth: number; height: number;
  parameters?: { panelThickness?: number; doorCount?: number; drawerCount?: number; shelfCount?: number };
}): CabinetSpec {
  const configuration: CabinetConfiguration = item.kind === 'kitchen-wall' ? 'wall'
    : item.kind === 'wardrobe' ? 'wardrobe'
    : item.kind === 'vanity' ? 'vanity'
    : item.height > 1.8 ? 'tall' : 'base';
  return {
    id: item.id, name: item.kind, configuration, width: item.width, depth: item.depth, height: item.height,
    panelThickness: item.parameters?.panelThickness ?? 0.018, backThickness: 0.006,
    toeKickHeight: configuration === 'wall' ? 0 : Math.min(0.12, item.height * 0.12),
    shelfCount: item.parameters?.shelfCount ?? 0, doorCount: item.parameters?.doorCount ?? 0,
    drawerCount: item.parameters?.drawerCount ?? 0, reveal: 0.003, drawerClearance: 0.002, includeBack: true
  };
}
