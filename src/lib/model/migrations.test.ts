import { describe, expect, it } from 'vitest';
import { createEmptyProject } from './types';
import { migrateProjectData } from './migrations';

describe('migrateProjectData', () => {
  it('normalizes projects saved before BIM collections were added', () => {
    const legacy = createEmptyProject();
    delete legacy.wallAssemblies; delete legacy.grids; delete legacy.dimensions;
    delete legacy.annotations; delete legacy.sheets; delete legacy.slabs;
    const migrated = migrateProjectData(legacy);
    expect(migrated).not.toBeNull();
    expect(migrated?.wallAssemblies).toEqual([]);
    expect(migrated?.dimensions).toEqual([]);
    expect(migrated?.sheets).toEqual([]);
    expect(migrated?.slabs).toEqual([]);
  });
  it('preserves existing collection contents and project identity', () => {
    const project = createEmptyProject('Apartment');
    project.grids = [{id:'g1',name:'A',start:{x:0,y:0},end:{x:5,y:0}}];
    const result = migrateProjectData(project);
    expect(result?.id).toBe(project.id);
    expect(result?.name).toBe('Apartment');
    expect(result?.grids).toEqual(project.grids);
  });
  it('rejects unsupported versions and malformed core data', () => {
    expect(migrateProjectData({schemaVersion:99})).toBeNull();
    expect(migrateProjectData({schemaVersion:1,id:'x',name:'bad',units:'m',levels:'bad',walls:[]})).toBeNull();
  });
});
