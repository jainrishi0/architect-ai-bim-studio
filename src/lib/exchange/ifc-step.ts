import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
  const origin=emit('IFCCARTESIANPOINT','(0.,0.,0.)'),zDir=emit('IFCDIRECTION','(0.,0.,1.)'),xDir=emit('IFCDIRECTION','(1.,0.,0.)');
  const worldAxis=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),context=emit('IFCGEOMETRICREPRESENTATIONCONTEXT',`$,'Model',3,1.E-5,#${worldAxis},import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
),bodyContext=emit('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',`'Body','Model',*,*,*,*,#${context},$,.MODEL_VIEW.,import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
  const origin=emit('IFCCARTESIANPOINT','(0.,0.,0.)'),zDir=emit('IFCDIRECTION','(0.,0.,1.)'),xDir=emit('IFCDIRECTION','(1.,0.,0.)');
  const worldAxis=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),context=emit('IFCGEOMETRICREPRESENTATIONCONTEXT',`$,'Model',3,1.E-5,#${worldAxis},import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
),bodyContext=emit('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',`);
  const lengthUnit=emit('IFCSIUNIT','*,.LENGTHUNIT.,$,.METRE.'),areaUnit=emit('IFCSIUNIT','*,.AREAUNIT.,$,.SQUARE_METRE.'),volumeUnit=emit('IFCSIUNIT','*,.VOLUMEUNIT.,$,.CUBIC_METRE.'),unitAssignment=emit('IFCUNITASSIGNMENT',`(#${lengthUnit},#${areaUnit},#${volumeUnit})`);
  const projectRef=emit('IFCPROJECT',`${guid(project.id)},$,${stepString(project.name)},$,$,$,$,(#${context}),#${unitAssignment}`);
  const worldPlacement=emit('IFCLOCALPLACEMENT',`$,#${worldAxis}`),sitePlacement=emit('IFCLOCALPLACEMENT',`#${worldPlacement},#${worldAxis}`),buildingPlacement=emit('IFCLOCALPLACEMENT',`#${sitePlacement},#${worldAxis}`);
  const siteRef=emit('IFCSITE',`${guid(project.id+'-site')},$,${stepString('Site')},$,$,#${sitePlacement},$,$,$,$,$,$,$,import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
);
  const buildingRef=emit('IFCBUILDING',`${guid(project.id+'-building')},$,${stepString(project.name)},$,$,#${buildingPlacement},$,$,.ELEMENT.,$,$,import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
);
  const relSite=emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-site')},$,${stepString('Project site')},$,#${projectRef},(#${siteRef})`);
  const relBuilding=emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-building')},$,${stepString('Site building')},$,#${siteRef},(#${buildingRef})`);
  const storeyRefs=new Map<string,number>(),storeyPlacementRefs=new Map<string,number>();
  for(const s of draft.storeys){const elevation=project.levels.find(x=>x.id===s.sourceId)?.elevation??0,point=emit('IFCCARTESIANPOINT',`(0.,0.,${elevation})`),axis=emit('IFCAXIS2PLACEMENT3D',`#${point},#${zDir},#${xDir}`),placement=emit('IFCLOCALPLACEMENT',`#${buildingPlacement},#${axis}`);storeyPlacementRefs.set(s.sourceId,placement);const ref=emit('IFCBUILDINGSTOREY',`${guid(s.sourceId)},$,${stepString(s.name)},$,$,#${placement},$,$,.ELEMENT.,${elevation}`);storeyRefs.set(s.sourceId,ref);refs.set(s.globalId,ref);}
  emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-storeys')},$,${stepString('Building storeys')},$,#${buildingRef},(${[...storeyRefs.values()].map(x=>'#'+x).join(',')})`);
  const geometryRefs=new Map<string,{placement:number;representation:number}>();
  const makeProfile=(width:number,depth:number,centered=false)=>{const p=emit('IFCCARTESIANPOINT',centered?`(-${width/2},-${depth/2})`:'(0.,0.)'),d=emit('IFCDIRECTION','(1.,0.)'),axis=emit('IFCAXIS2PLACEMENT2D',`#${p},#${d}`);return emit('IFCRECTANGLEPROFILEDEF',`.AREA.,$,#${axis},${width},${depth}`);};
  const makeSolid=(profile:number,axis:number,depth:number)=>{const direction=emit('IFCDIRECTION','(0.,0.,1.)'),solid=emit('IFCEXTRUDEDAREASOLID',`#${profile},#${axis},#${direction},${depth}`),rep=emit('IFCSHAPEREPRESENTATION',`#${bodyContext},'Body','SweptSolid',(#${solid})`),shape=emit('IFCPRODUCTDEFINITIONSHAPE',`$,$,(#${rep})`);return shape;};
  for(const wall of project.walls){
    const dx=wall.end.x-wall.start.x,dy=wall.end.y-wall.start.y,length=Math.hypot(dx,dy),storey=storeyPlacementRefs.get(wall.levelId);if(length<1e-6||!storey)continue;
    const point=emit('IFCCARTESIANPOINT',`(${wall.start.x},${wall.start.y},0.)`),axisDir=emit('IFCDIRECTION',`(${dy/length},${-dx/length},0.)`),refDir=emit('IFCDIRECTION',`(${dx/length},${dy/length},0.)`),axis=emit('IFCAXIS2PLACEMENT3D',`#${point},#${axisDir},#${refDir}`),placement=emit('IFCLOCALPLACEMENT',`#${storey},#${axis}`),profile=makeProfile(length,wall.height),localOrigin=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),representation=makeSolid(profile,localOrigin,wall.thickness);
    geometryRefs.set(wall.id,{placement,representation});
  }
  for(const column of project.columns??[]){
    const storey=storeyPlacementRefs.get(column.levelId);if(!storey||column.height<=0)continue;
    const point=emit('IFCCARTESIANPOINT',`(${column.position.x},${column.position.y},0.)`),ref=emit('IFCDIRECTION',`(${Math.cos(column.rotation)},${Math.sin(column.rotation)},0.)`),axis=emit('IFCAXIS2PLACEMENT3D',`#${point},#${zDir},#${ref}`),placement=emit('IFCLOCALPLACEMENT',`#${storey},#${axis}`);
    let profile:number;if(column.shape==='circular'){const p=emit('IFCCARTESIANPOINT','(0.,0.)'),d=emit('IFCDIRECTION','(1.,0.)'),a=emit('IFCAXIS2PLACEMENT2D',`#${p},#${d}`);profile=emit('IFCCIRCLEPROFILEDEF',`.AREA.,$,#${a},${column.width/2}`);}else profile=makeProfile(column.width,column.depth);
    const localOrigin=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),representation=makeSolid(profile,localOrigin,column.height);geometryRefs.set(column.id,{placement,representation});
  }
  for(const beam of project.beams??[]){
    const dx=beam.end.x-beam.start.x,dy=beam.end.y-beam.start.y,length=Math.hypot(dx,dy),storey=storeyPlacementRefs.get(beam.levelId);if(length<1e-6||!storey)continue;
    const point=emit('IFCCARTESIANPOINT',`(${beam.start.x},${beam.start.y},${beam.elevationOffset-beam.depth/2})`),axisDir=emit('IFCDIRECTION',`(${dx/length},${dy/length},0.)`),refDir=emit('IFCDIRECTION',`(${-dy/length},${dx/length},0.)`),axis=emit('IFCAXIS2PLACEMENT3D',`#${point},#${axisDir},#${refDir}`),placement=emit('IFCLOCALPLACEMENT',`#${storey},#${axis}`),profile=makeProfile(beam.width,beam.depth,true),localOrigin=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),representation=makeSolid(profile,localOrigin,length);geometryRefs.set(beam.id,{placement,representation});
  }
  const elementRefs=new Map<string,number>();
  for(const e of draft.elements){const geom=geometryRefs.get(e.sourceId),args=`${guid(e.sourceId)},$,${stepString(e.name)},$,$,${geom?'#'+geom.placement:'
  const grouped=new Map<string,number[]>();
  for(const e of draft.elements){const storey=storeyRefs.get(e.storeyId??'');const item=elementRefs.get(e.globalId);if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);}
  for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',`${guid(project.id+'-contains-'+level)},$,${stepString('Storey elements')},$,( ${items.map(x=>'#'+x).join(',')} ),#${storeyRefs.get(level)}`);
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelFillsElement')){const opening=elementRefs.get(rel.relatingId),filling=elementRefs.get(rel.relatedId);if(opening&&filling)emit('IFCRELFILLSELEMENT',`${guid(project.id+'-fill-'+rel.relatedId)},$,${stepString('Opening fill')},$,#${opening},#${filling}`);}
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelVoidsElement')){const host=elementRefs.get(rel.relatingId),opening=elementRefs.get(rel.relatedId);if(host&&opening)emit('IFCRELVOIDSELEMENT',`${guid(project.id+'-void-'+rel.relatedId)},$,${stepString('Hosted opening')},$,#${host},#${opening}`);}
  for(const e of draft.elements)for(const set of e.propertySets){const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',`${stepString(p.name)},$,${stepValue(p.value)},$`));const pset=emit('IFCPROPERTYSET',`${guid(e.sourceId+'-'+set.name)},$,${stepString(set.name)},$,( ${props.map(x=>'#'+x).join(',')} )`);const obj=elementRefs.get(e.globalId);if(obj)emit('IFCRELDEFINESBYPROPERTIES',`${guid(e.sourceId+'-pset-'+set.name)},$,${stepString('Element properties')},$,(#${obj}),#${pset}`);}
  return `ISO-10303-21;\\nHEADER;\\nFILE_DESCRIPTION(('Architect AI BIM Studio semantic data export; geometry and full IFC4 schema compliance not yet guaranteed'),'2;1');\\nFILE_NAME(${stepString(project.name+'.ifc')},'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');\\nFILE_SCHEMA(('IFC4'));\\nENDSEC;\\nDATA;\\n${lines.join('\\n')}\\nENDSEC;\\nEND-ISO-10303-21;\\n`;
}
},${geom?'#'+geom.representation:'
  const grouped=new Map<string,number[]>();
  for(const e of draft.elements){const storey=storeyRefs.get(e.storeyId??'');const item=elementRefs.get(e.globalId);if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);}
  for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',`${guid(project.id+'-contains-'+level)},$,${stepString('Storey elements')},$,( ${items.map(x=>'#'+x).join(',')} ),#${storeyRefs.get(level)}`);
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelFillsElement')){const opening=elementRefs.get(rel.relatingId),filling=elementRefs.get(rel.relatedId);if(opening&&filling)emit('IFCRELFILLSELEMENT',`${guid(project.id+'-fill-'+rel.relatedId)},$,${stepString('Opening fill')},$,#${opening},#${filling}`);}
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelVoidsElement')){const host=elementRefs.get(rel.relatingId),opening=elementRefs.get(rel.relatedId);if(host&&opening)emit('IFCRELVOIDSELEMENT',`${guid(project.id+'-void-'+rel.relatedId)},$,${stepString('Hosted opening')},$,#${host},#${opening}`);}
  for(const e of draft.elements)for(const set of e.propertySets){const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',`${stepString(p.name)},$,${stepValue(p.value)},$`));const pset=emit('IFCPROPERTYSET',`${guid(e.sourceId+'-'+set.name)},$,${stepString(set.name)},$,( ${props.map(x=>'#'+x).join(',')} )`);const obj=elementRefs.get(e.globalId);if(obj)emit('IFCRELDEFINESBYPROPERTIES',`${guid(e.sourceId+'-pset-'+set.name)},$,${stepString('Element properties')},$,(#${obj}),#${pset}`);}
  return `ISO-10303-21;\\nHEADER;\\nFILE_DESCRIPTION(('Architect AI BIM Studio semantic data export; geometry and full IFC4 schema compliance not yet guaranteed'),'2;1');\\nFILE_NAME(${stepString(project.name+'.ifc')},'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');\\nFILE_SCHEMA(('IFC4'));\\nENDSEC;\\nDATA;\\n${lines.join('\\n')}\\nENDSEC;\\nEND-ISO-10303-21;\\n`;
}
},import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
  const origin=emit('IFCCARTESIANPOINT','(0.,0.,0.)'),zDir=emit('IFCDIRECTION','(0.,0.,1.)'),xDir=emit('IFCDIRECTION','(1.,0.,0.)');
  const worldAxis=emit('IFCAXIS2PLACEMENT3D',`#${origin},#${zDir},#${xDir}`),context=emit('IFCGEOMETRICREPRESENTATIONCONTEXT',`$,'Model',3,1.E-5,#${worldAxis},import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
),bodyContext=emit('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',`'Body','Model',*,*,*,*,#${context},$,.MODEL_VIEW.`);
  const lengthUnit=emit('IFCSIUNIT','*,.LENGTHUNIT.,$,.METRE.'),areaUnit=emit('IFCSIUNIT','*,.AREAUNIT.,$,.SQUARE_METRE.'),volumeUnit=emit('IFCSIUNIT','*,.VOLUMEUNIT.,$,.CUBIC_METRE.'),unitAssignment=emit('IFCUNITASSIGNMENT',`(#${lengthUnit},#${areaUnit},#${volumeUnit})`);
  const projectRef=emit('IFCPROJECT',`${guid(project.id)},$,${stepString(project.name)},$,$,$,$,(#${context}),#${unitAssignment}`);
  const worldPlacement=emit('IFCLOCALPLACEMENT',`$,#${worldAxis}`),sitePlacement=emit('IFCLOCALPLACEMENT',`#${worldPlacement},#${worldAxis}`),buildingPlacement=emit('IFCLOCALPLACEMENT',`#${sitePlacement},#${worldAxis}`);
  const siteRef=emit('IFCSITE',`${guid(project.id+'-site')},$,${stepString('Site')},$,$,#${sitePlacement},$,$,$,$,$,$,$,import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
);
  const buildingRef=emit('IFCBUILDING',`${guid(project.id+'-building')},$,${stepString(project.name)},$,$,#${buildingPlacement},$,$,.ELEMENT.,$,$,import type { Project, BIMProperty } from '../model/types';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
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
export function buildIfcExchangeDraft(project: Project): IfcExchangeDraft {
  const warnings: string[] = [];
  const storeys: IfcEntityDraft[] = project.levels.map(level => ({globalId:level.id,entityType:'IfcBuildingStorey',name:level.name,sourceId:level.id,propertySets:[]}));
  const elements: IfcEntityDraft[] = [], relationships: IfcExchangeDraft['relationships']=[];
  const add=(entity:IfcEntityDraft)=>{elements.push(entity);if(entity.storeyId&&storeys.some(s=>s.sourceId===entity.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:entity.storeyId,relatedId:entity.globalId});else warnings.push(`Element "${entity.name}" has no resolvable storey relationship.`);};
  project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
  project.openings.forEach(o=>{const type=o.kind==='door'?'IfcDoor':'IfcWindow',storeyId=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void';add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId,propertySets:[{name:'Pset_OpeningElementCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});add({globalId:o.id,entityType:type,name:o.id,sourceId:o.id,storeyId,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}]}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId});relationships.push({type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push(`Opening "${o.id}" has a missing host wall.`);});
  project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
  project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
  project.columns?.forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
  project.beams?.forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
  project.stairs?.forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers},{name:'Rotation',value:st.rotation}]}]}));
  project.ramps?.forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:rampRatio(r.run,r.rise)},{name:'SlabThickness',value:r.thickness}]}]}));
  project.railings?.forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
  project.roofs?.forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'SlopeDirection',value:r.slopeDirection},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:r.polygon.length>=3?roofArea(r.polygon):0}]}]}));
  return {format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/** IFC STEP string literal escaping (apostrophes doubled; control characters removed). */
function stepString(value:string):string { return "'" + value.replace(/[\u0000-\u001F\u007F]/g,' ').replace(/'/g,"''") + "'"; }
function stepGuid(value:string,index:number):string {
  // IFC GlobalId is a 22-character base-64 value. Stable hashing supports native IDs
  // that are not UUIDs too; two independent 64-bit lanes reduce accidental collisions.
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;
  for(const ch of value){const c=BigInt(ch.codePointAt(0)!);a=((a^c)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(c+BigInt(index)))*0x100000001b3n)&0xffffffffffffffffn;}
  let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=alphabet[Number(n&63n)]+out;n>>=6n;}
  return out;
}
function roofArea(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function rampRatio(run:number,rise:number):number{return rise>0?run/rise:0;}
function stepValue(value:string|number|boolean):string {
  if(typeof value==='boolean')return value?'.T.':'.F.';
  if(typeof value==='number')return Number.isFinite(value)?String(value):'$';
  return stepString(value);
}

/**
 * Export a conservative IFC4 STEP semantic model. This first writer preserves
 * spatial hierarchy, element types, host/containment relations and property values.
 * It intentionally does not claim solid geometry or complete schema coverage yet.
 */
export function exportIfc4Step(project:Project):string {
  const draft=buildIfcExchangeDraft(project),lines:string[]=[];
  let next=1;const refs=new Map<string,number>();
  const emit=(entity:string,args:string)=>{const id=next++;lines.push(`#${id}=${entity}(${args});`);return id;};
  const guid=(id:string)=>stepString(stepGuid(id,0));
);
  const relSite=emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-site')},$,${stepString('Project site')},$,#${projectRef},(#${siteRef})`);
  const relBuilding=emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-building')},$,${stepString('Site building')},$,#${siteRef},(#${buildingRef})`);
  const storeyRefs=new Map<string,number>(),storeyPlacementRefs=new Map<string,number>();
  for(const s of draft.storeys){const elevation=project.levels.find(x=>x.id===s.sourceId)?.elevation??0,point=emit('IFCCARTESIANPOINT',`(0.,0.,${elevation})`),axis=emit('IFCAXIS2PLACEMENT3D',`#${point},#${zDir},#${xDir}`),placement=emit('IFCLOCALPLACEMENT',`#${buildingPlacement},#${axis}`);storeyPlacementRefs.set(s.sourceId,placement);const ref=emit('IFCBUILDINGSTOREY',`${guid(s.sourceId)},$,${stepString(s.name)},$,$,#${placement},$,$,.ELEMENT.,${elevation}`);storeyRefs.set(s.sourceId,ref);refs.set(s.globalId,ref);}
  emit('IFCRELAGGREGATES',`${guid(project.id+'-rel-storeys')},$,${stepString('Building storeys')},$,#${buildingRef},(${[...storeyRefs.values()].map(x=>'#'+x).join(',')})`);
;const ref=emit(e.entityType.toUpperCase(),args);elementRefs.set(e.globalId,ref);refs.set(e.globalId,ref);}
  const grouped=new Map<string,number[]>();
  for(const e of draft.elements){const storey=storeyRefs.get(e.storeyId??'');const item=elementRefs.get(e.globalId);if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);}
  for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',`${guid(project.id+'-contains-'+level)},$,${stepString('Storey elements')},$,( ${items.map(x=>'#'+x).join(',')} ),#${storeyRefs.get(level)}`);
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelFillsElement')){const opening=elementRefs.get(rel.relatingId),filling=elementRefs.get(rel.relatedId);if(opening&&filling)emit('IFCRELFILLSELEMENT',`${guid(project.id+'-fill-'+rel.relatedId)},$,${stepString('Opening fill')},$,#${opening},#${filling}`);}
  for(const rel of draft.relationships.filter(r=>r.type==='IfcRelVoidsElement')){const host=elementRefs.get(rel.relatingId),opening=elementRefs.get(rel.relatedId);if(host&&opening)emit('IFCRELVOIDSELEMENT',`${guid(project.id+'-void-'+rel.relatedId)},$,${stepString('Hosted opening')},$,#${host},#${opening}`);}
  for(const e of draft.elements)for(const set of e.propertySets){const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',`${stepString(p.name)},$,${stepValue(p.value)},$`));const pset=emit('IFCPROPERTYSET',`${guid(e.sourceId+'-'+set.name)},$,${stepString(set.name)},$,( ${props.map(x=>'#'+x).join(',')} )`);const obj=elementRefs.get(e.globalId);if(obj)emit('IFCRELDEFINESBYPROPERTIES',`${guid(e.sourceId+'-pset-'+set.name)},$,${stepString('Element properties')},$,(#${obj}),#${pset}`);}
  return `ISO-10303-21;\\nHEADER;\\nFILE_DESCRIPTION(('Architect AI BIM Studio semantic data export; geometry and full IFC4 schema compliance not yet guaranteed'),'2;1');\\nFILE_NAME(${stepString(project.name+'.ifc')},'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');\\nFILE_SCHEMA(('IFC4'));\\nENDSEC;\\nDATA;\\n${lines.join('\\n')}\\nENDSEC;\\nEND-ISO-10303-21;\\n`;
}
