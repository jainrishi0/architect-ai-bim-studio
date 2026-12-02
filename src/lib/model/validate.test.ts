import { describe, expect, it } from 'vitest';
import { createEmptyProject } from './types';
import { validateProject } from './validate';

describe('validateProject', () => {
  it('accepts a newly created empty project', () => {
    expect(validateProject(createEmptyProject())).toEqual([]);
  });
  it('validates roof pitch and polygon dimensions',()=>{const p=createEmptyProject();p.roofs=[{id:'RF1',name:'Roof',polygon:[{x:0,y:0},{x:1,y:0}],thickness:.15,pitchDegrees:90,slopeDirection:0,levelId:p.levels[0].id,elevationOffset:3}];expect(validateProject(p).map(i=>i.code)).toContain('INVALID_ROOF_GEOMETRY');});
  it('validates railing run and post spacing',()=>{const p=createEmptyProject();p.railings=[{id:'RA1',start:{x:0,y:0},end:{x:0,y:0},height:1,profileWidth:.05,postSpacing:0,baseOffset:0,levelId:p.levels[0].id}];expect(validateProject(p).map(i=>i.code)).toContain('INVALID_RAILING_GEOMETRY');});
  it('flags ramp slopes beyond the 1:12 design target',()=>{const p=createEmptyProject();p.ramps=[{id:'R1',position:{x:0,y:0},width:1.2,run:2,rise:.3,thickness:.15,rotation:0,levelId:p.levels[0].id}];expect(validateProject(p).map(i=>i.code)).toContain('RAMP_SLOPE_EXCEEDS_1_12');});
  it('validates stair dimensions and riser count',()=>{const p=createEmptyProject();p.stairs=[{id:'ST1',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:0,rotation:0,levelId:p.levels[0].id}];expect(validateProject(p).map(i=>i.code)).toContain('INVALID_STAIR_GEOMETRY');});
  it('validates structural beam spans and level association',()=>{const p=createEmptyProject();p.beams=[{id:'B1',start:{x:0,y:0},end:{x:0,y:0},width:.2,depth:.3,levelId:'missing',elevationOffset:2.8}];const codes=validateProject(p).map(i=>i.code);expect(codes).toContain('INVALID_BEAM_GEOMETRY');expect(codes).toContain('MISSING_LEVEL');});
  it('validates typed columns and their storey association',()=>{
    const project=createEmptyProject();project.columns=[{id:'C1',position:{x:0,y:0},shape:'rectangular',width:.3,depth:.3,height:3,rotation:0,levelId:project.levels[0].id}];expect(validateProject(project)).toEqual([]);
    project.columns[0].width=0;expect(validateProject(project).map(i=>i.code)).toContain('INVALID_COLUMN_GEOMETRY');
  });
  it('detects zero-length walls and missing levels', () => {
    const project = createEmptyProject();
    project.walls.push({ id: 'wall-a', start: { x: 0, y: 0 }, end: { x: 0, y: 0 }, thickness: 0.15, height: 3, levelId: 'missing' });
    const issues = validateProject(project);
    expect(issues.map((issue) => issue.code)).toContain('DEGENERATE_WALL');
    expect(issues.map((issue) => issue.code)).toContain('MISSING_LEVEL');
  });
  it('detects orphaned and out-of-bounds openings', () => {
    const project = createEmptyProject();
    project.walls.push({ id: 'w', start: { x: 0, y: 0 }, end: { x: 4, y: 0 }, thickness: 0.15, height: 3, levelId: project.levels[0].id });
    project.openings.push({ id: 'o1', wallId: 'missing', kind: 'door', offset: 0, width: 1, height: 2, sill: 0 });
    project.openings.push({ id: 'o2', wallId: 'w', kind: 'window', offset: 3.5, width: 1, height: 1, sill: 1 });
    const codes = validateProject(project).map((issue) => issue.code);
    expect(codes).toContain('ORPHAN_OPENING');
    expect(codes).toContain('OPENING_OUT_OF_HOST_BOUNDS');
  });
  it('flags malformed wall assemblies before assignment/export', () => {
    const project = createEmptyProject();
    project.wallAssemblies = [{ id: 'assembly-bad', name: '', category: 'wall', layers: [] }];
    const issue = validateProject(project).find(item => item.code === 'INVALID_WALL_ASSEMBLY');
    expect(issue?.severity).toBe('error');
    expect(issue?.elementId).toBe('assembly-bad');
  });
  it('validates grid axis identity and geometry', () => {
    const project = createEmptyProject();
    project.grids = [
      { id: 'grid-good', name: 'A', start: { x: 0, y: 0 }, end: { x: 5, y: 0 } },
      { id: 'grid-bad', name: ' ', start: { x: 1, y: 1 }, end: { x: 1, y: 1 } }
    ];
    const invalid = validateProject(project).find(issue => issue.code === 'INVALID_GRID_AXIS');
    expect(invalid?.elementId).toBe('grid-bad');
  });
  it('rejects non-finite hosted opening values instead of letting NaN pass bounds checks', () => {
    const project=createEmptyProject(),level=project.levels[0].id;
    project.walls.push({id:'w',start:{x:0,y:0},end:{x:4,y:0},thickness:.15,height:3,levelId:level});
    project.openings.push({id:'o',wallId:'w',kind:'window',offset:NaN,width:1,height:1,sill:1});
    expect(validateProject(project).some(issue=>issue.code==='NON_FINITE_OPENING')).toBe(true);
  });
  it('reports missing assigned material finishes and invalid dimension geometry', () => {
    const project=createEmptyProject(),level=project.levels[0].id;
    project.walls.push({id:'w',start:{x:0,y:0},end:{x:2,y:0},thickness:.1,height:2,levelId:level,finishId:'gone'});
    project.dimensions=[{id:'d',start:{x:0,y:0},end:{x:0,y:0},offset:0,levelId:level,type:'aligned'}];
    const codes=validateProject(project).map(issue=>issue.code);
    expect(codes).toContain('UNKNOWN_WALL_FINISH');expect(codes).toContain('INVALID_DIMENSION_GEOMETRY');
  });
  it('detects duplicate identifiers across model categories', () => {
    const project = createEmptyProject();
    project.walls.push({ id: project.levels[0].id, start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, thickness: 0.1, height: 2, levelId: project.levels[0].id });
    expect(validateProject(project).some((issue) => issue.code === 'DUPLICATE_OR_EMPTY_ID')).toBe(true);
  });
});
