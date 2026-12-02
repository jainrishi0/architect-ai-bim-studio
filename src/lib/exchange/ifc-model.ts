import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement';
export interface IfcPropertySetDraft { name: string; properties: BIMProperty[]; }
export interface IfcEntityDraft {
  globalId: string; entityType: IfcEntityType; name: string; sourceId: string;
  storeyId?: string; propertySets: IfcPropertySetDraft[];
}
export interface IfcExchangeDraft {
  format: 'IFC4-DRAFT-MAPPING'; projectId: string; projectName: string;
  storeys: IfcEntityDraft[]; elements: IfcEntityDraft[];
  relationships: { type: 'IfcRelContainedInSpatialStructure' | 'IfcRelVoidsElement' | 'IfcRelFillsElement'; relatingId: string; relatedId: string }[];
  warnings: string[];
}

/**
 * Creates a deterministic, inspectable IFC mapping draft from native BIM data.
 * This is deliberately NOT an IFC STEP writer; it establishes mapping and relationship
 * semantics before a standards-compliant serializer and round-trip tests are added.
 */
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map((level) => ({
    globalId: level.id, entityType: 'IfcBuildingStorey', name: level.name, sourceId: level.id, propertySets: []
  }));
  const elements: IfcEntityDraft[] = [];
  const relationships: IfcExchangeDraft['relationships'] = [];
  const add = (entity: IfcEntityDraft) => {
    elements.push(entity);
    if (entity.storeyId && storeys.some((storey) => storey.sourceId === entity.storeyId)) {
      relationships.push({ type: 'IfcRelContainedInSpatialStructure', relatingId: entity.storeyId, relatedId: entity.globalId });
    } else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);
  };
  project.walls.forEach((wall) => add({
    globalId: wall.id, entityType: 'IfcWall', name: wall.id, sourceId: wall.id, storeyId: wall.levelId,
    propertySets: [{ name: 'Pset_WallCommon', properties: [{ name: 'IsExternal', value: false }, ...(wall.properties ?? [])] }]
  }));
  project.openings.forEach((opening) => {
    const type = opening.kind === 'door' ? 'IfcDoor' : 'IfcWindow';
    add({ globalId: opening.id, entityType: type, name: opening.id, sourceId: opening.id,
      storeyId: project.walls.find((wall) => wall.id === opening.wallId)?.levelId,
      propertySets: [{ name: opening.kind === 'door' ? 'Pset_DoorCommon' : 'Pset_WindowCommon', properties: [
        { name: 'Width', value: opening.width, unit: 'project length' }, { name: 'Height', value: opening.height, unit: 'project length' }
      ] }]
    });
    if (project.walls.some((wall) => wall.id === opening.wallId)) {
      relationships.push({ type: 'IfcRelVoidsElement', relatingId: opening.wallId, relatedId: opening.id });
    } else warnings.push(`Opening "${opening.id}" has a missing host wall.`);
  });
  project.rooms.forEach((room) => add({ globalId: room.id, entityType: 'IfcSpace', name: room.name, sourceId: room.id, storeyId: room.levelId,
    propertySets: [{ name: 'Pset_SpaceCommon', properties: [{ name: 'GrossFloorArea', value: room.area, unit: 'project area' }] }]
  }));
  project.furniture.forEach((item) => add({ globalId: item.id, entityType: 'IfcFurnishingElement', name: item.kind, sourceId: item.id, storeyId: item.levelId,
    propertySets: [{ name: 'Pset_Furniture', properties: [{ name: 'OverallWidth', value: item.width }, { name: 'OverallDepth', value: item.depth }, { name: 'OverallHeight', value: item.height }] }]
  }));
  return { format: 'IFC4-DRAFT-MAPPING', projectId: project.id, projectName: project.name, storeys, elements, relationships, warnings };
}
