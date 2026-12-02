import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/types';
import { buildIfcExchangeDraft } from './ifc-model';

describe('IFC exchange mapping draft', () => {
  it('maps native walls and hosted openings to IFC entity types and relations', () => {
    const project = createEmptyProject('IFC test');
    const levelId = project.levels[0].id;
    project.walls.push({ id: 'wall-1', start: { x: 0, y: 0 }, end: { x: 4, y: 0 }, thickness: 0.2, height: 3, levelId });
    project.openings.push({ id: 'door-1', wallId: 'wall-1', kind: 'door', offset: 1, width: 0.9, height: 2.1, sill: 0 });
    const draft = buildIfcExchangeDraft(project);
    expect(draft.elements.map((entity) => entity.entityType)).toEqual(['IfcWall', 'IfcDoor']);
    expect(draft.relationships).toContainEqual({ type: 'IfcRelVoidsElement', relatingId: 'wall-1', relatedId: 'door-1' });
    expect(draft.warnings).toEqual([]);
  });
  it('reports elements with unresolved spatial containment', () => {
    const project = createEmptyProject();
    project.walls.push({ id: 'wall-x', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, thickness: 0.1, height: 2, levelId: 'unknown' });
    expect(buildIfcExchangeDraft(project).warnings.length).toBe(1);
  });
});
