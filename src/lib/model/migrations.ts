import type { Project } from './types';

/**
 * Normalizes persisted schema-v1 projects written before optional BIM collections
 * existed. This is a compatibility boundary, not a permissive repair of geometry.
 */
export function migrateProjectData(value: unknown): Project | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (data.schemaVersion !== 1 || typeof data.id !== 'string' || typeof data.name !== 'string' ||
      !['mm','cm','m','ft','in'].includes(String(data.units)) ||
      !Array.isArray(data.levels) || !Array.isArray(data.walls)) return null;
  const listFields = ['openings','rooms','furniture','finishes'] as const;
  for (const field of listFields) if (data[field] !== undefined && !Array.isArray(data[field])) return null;
  const optionalCollections = ['wallAssemblies','grids','dimensions','annotations','sheets','slabs','columns','beams','stairs','ramps','railings','roofs','mepDevices','mepRuns'] as const;
  for (const field of optionalCollections) if (data[field] !== undefined && !Array.isArray(data[field])) return null;
  const normalized = {
    ...data,
    openings: data.openings ?? [],
    rooms: data.rooms ?? [],
    slabs: data.slabs ?? [],
    columns: data.columns ?? [],
    beams: data.beams ?? [],
    stairs: data.stairs ?? [],
    ramps: data.ramps ?? [],
    railings: data.railings ?? [],
    roofs: data.roofs ?? [],
    mepDevices: data.mepDevices ?? [],
    mepRuns: data.mepRuns ?? [],
    furniture: data.furniture ?? [],
    finishes: data.finishes ?? [],
    wallAssemblies: data.wallAssemblies ?? [],
    grids: data.grids ?? [],
    dimensions: data.dimensions ?? [],
    annotations: data.annotations ?? [],
    sheets: data.sheets ?? []
  };
  return normalized as unknown as Project;
}
