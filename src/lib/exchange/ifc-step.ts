import type { Project, BIMProperty, Point2D } from '../model/types';
import { buildMultiPlaneRoof } from '../geometry/multi-plane-roofs';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcDistributionElement' | 'IfcFlowSegment' | 'IfcSlab' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
export interface IfcPropertySetDraft { name: string; properties: BIMProperty[]; }
export interface IfcEntityDraft { globalId:string; entityType:IfcEntityType; name:string; sourceId:string; storeyId?:string; propertySets:IfcPropertySetDraft[]; }
export interface IfcExchangeDraft {
  format:'IFC4-DRAFT-MAPPING'; projectId:string; projectName:string;
  storeys:IfcEntityDraft[]; elements:IfcEntityDraft[];
  relationships:{type:'IfcRelContainedInSpatialStructure'|'IfcRelVoidsElement'|'IfcRelFillsElement';relatingId:string;relatedId:string}[];
  warnings:string[];
}
function areaOf(p:Point2D[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function stepString(v:string):string{return "'"+v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/'/g,"''")+"'";}
function stepReal(v:number):string{if(!Number.isFinite(v))throw new Error('IFC real value must be finite.');const text=String(v);return /[.eE]/.test(text)?text:text+'.';}
function stepGuid(v:string):string{const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;for(const c of v){const n=BigInt(c.codePointAt(0)!);a=((a^n)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(n+1n))*0x100000001b3n)&0xffffffffffffffffn;}let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=chars[Number(n&63n)]+out;n>>=6n;}return out;}
function valueStep(v:string|number|boolean):string{if(typeof v==='boolean')return 'IFCBOOLEAN('+(v?'.T.':'.F.')+')';if(typeof v==='number')return Number.isFinite(v)?'IFCREAL('+stepReal(v)+')':'
export function buildIfcExchangeDraft(project:Project):IfcExchangeDraft{
 const warnings:string[]=[],storeys:IfcEntityDraft[]=project.levels.map(l=>({globalId:l.id,entityType:'IfcBuildingStorey',name:l.name,sourceId:l.id,propertySets:[]})),elements:IfcEntityDraft[]=[],relationships:IfcExchangeDraft['relationships']=[];
 const add=(e:IfcEntityDraft)=>{elements.push(e);if(e.storeyId&&storeys.some(s=>s.sourceId===e.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:e.storeyId,relatedId:e.globalId});else warnings.push('Element '+e.name+' has no resolvable storey.');};
 project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
 project.openings.forEach(o=>{const sid=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void',fillType=o.kind==='door'?'IfcDoor':'IfcWindow',props=[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}];add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId:sid,propertySets:[{name:'Pset_OpeningElementCommon',properties:props}]});add({globalId:o.id,entityType:fillType,name:o.id,sourceId:o.id,storeyId:sid,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:props}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId},{type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push('Opening '+o.id+' has no host wall.');});
 (project.mepDevices??[]).forEach(d=>add({globalId:d.id,entityType:'IfcDistributionElement',name:d.name,sourceId:d.id,storeyId:d.levelId,propertySets:[{name:'Pset_DistributionElementCommon',properties:[{name:'System',value:d.system},{name:'Kind',value:d.kind},{name:'OverallWidth',value:d.width},{name:'OverallDepth',value:d.depth},{name:'OverallHeight',value:d.height},{name:'Elevation',value:d.elevation},{name:'FlowRate',value:d.flowRate??0},{name:'ElectricalLoad',value:d.electricalLoad??0}]}]}));
 (project.mepRuns??[]).forEach(r=>add({globalId:r.id,entityType:'IfcFlowSegment',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_DistributionFlowElementCommon',properties:[{name:'System',value:r.system},{name:'Kind',value:r.kind},{name:'RunLength',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)},{name:'Width',value:r.width},{name:'Height',value:r.height},{name:'Diameter',value:r.diameter??0},{name:'Elevation',value:r.elevation},{name:'InsulationThickness',value:r.insulationThickness??0}]}]}));
 (project.slabs??[]).forEach(s=>add({globalId:s.id,entityType:'IfcSlab',name:s.name,sourceId:s.id,storeyId:s.levelId,propertySets:[{name:'Pset_SlabCommon',properties:[{name:'Thickness',value:s.thickness},{name:'GrossArea',value:areaOf(s.polygon)} ,...(s.properties??[])]}]}));
 project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
 project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
 (project.columns??[]).forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
 (project.beams??[]).forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
 (project.stairs??[]).forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers}]}]}));
 (project.ramps??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:r.rise>0?r.run/r.rise:0},{name:'SlabThickness',value:r.thickness}]}]}));
 (project.railings??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
 (project.roofs??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:areaOf(r.polygon)},{name:'Form',value:r.form??'single-plane'}]}]}));
 return{format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/**
 * IFC4 STEP exchange prototype.
 * Walls, columns, beams, slabs, rooms, furniture, stairs, ramps, railings, openings
 * and gable/hip roof faces receive preliminary geometry. It must pass an independent
 * IFC4 schema validator before production coordination use.
 */
export function exportIfc4Step(project:Project):string{
 const draft=buildIfcExchangeDraft(project),lines:string[]=[];let next=1;
 const emit=(entity:string,args:string)=>{const id=next++;lines.push('#'+id+'='+entity+'('+args+');');return id;};
 const ref=(id:number)=>'#'+id,guid=(id:string)=>stepString(stepGuid(id));
 const origin=emit('IFCCARTESIANPOINT','(0.,0.,0.)'),zDir=emit('IFCDIRECTION','(0.,0.,1.)'),xDir=emit('IFCDIRECTION','(1.,0.,0.)');
 const worldAxis=emit('IFCAXIS2PLACEMENT3D',ref(origin)+','+ref(zDir)+','+ref(xDir)),context=emit('IFCGEOMETRICREPRESENTATIONCONTEXT',"$,'Model',3,1.E-5,"+ref(worldAxis)+",$");
 const bodyContext=emit('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',"'Body','Model',*,*,*,*,"+ref(context)+",$,.MODEL_VIEW.,$");
 const lengthUnit=emit('IFCSIUNIT','*,.LENGTHUNIT.,$,.METRE.'),areaUnit=emit('IFCSIUNIT','*,.AREAUNIT.,$,.SQUARE_METRE.'),volumeUnit=emit('IFCSIUNIT','*,.VOLUMEUNIT.,$,.CUBIC_METRE.'),unitAssignment=emit('IFCUNITASSIGNMENT','('+[lengthUnit,areaUnit,volumeUnit].map(ref).join(',')+')');
 const projectRef=emit('IFCPROJECT',guid(project.id)+',$,'+stepString(project.name)+',$,$,$,$,('+ref(context)+'),'+ref(unitAssignment));
 const worldPlacement=emit('IFCLOCALPLACEMENT','$,'+ref(worldAxis)),sitePlacement=emit('IFCLOCALPLACEMENT',ref(worldPlacement)+','+ref(worldAxis)),buildingPlacement=emit('IFCLOCALPLACEMENT',ref(sitePlacement)+','+ref(worldAxis));
 const siteRef=emit('IFCSITE',guid(project.id+'-site')+',$,'+stepString('Site')+',$,$,'+ref(sitePlacement)+',$,$,.ELEMENT.,$,$,$,$,$');
 const buildingRef=emit('IFCBUILDING',guid(project.id+'-building')+',$,'+stepString(project.name)+',$,$,'+ref(buildingPlacement)+',$,$,.ELEMENT.,$,$,$');
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-site')+',$,'+stepString('Project site')+',$,'+ref(projectRef)+',('+ref(siteRef)+')');
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-building')+',$,'+stepString('Site building')+',$,'+ref(siteRef)+',('+ref(buildingRef)+')');
 const storeyRefs=new Map<string,number>(),storeyPlacementRefs=new Map<string,number>();
 for(const st of draft.storeys){const elev=project.levels.find(l=>l.id===st.sourceId)?.elevation??0,p=emit('IFCCARTESIANPOINT','(0.,0.,'+stepReal(elev)+')'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(zDir)+','+ref(xDir)),placement=emit('IFCLOCALPLACEMENT',ref(buildingPlacement)+','+ref(axis)),storey=emit('IFCBUILDINGSTOREY',guid(st.sourceId)+',$,'+stepString(st.name)+',$,$,'+ref(placement)+',$,$,.ELEMENT.,'+stepReal(elev));storeyRefs.set(st.sourceId,storey);storeyPlacementRefs.set(st.sourceId,placement);}
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-storeys')+',$,'+stepString('Building storeys')+',$,'+ref(buildingRef)+',('+Array.from(storeyRefs.values()).map(ref).join(',')+')');

 const geom=new Map<string,{placement:number;shape:number}>();
 const rectangle=(w:number,h:number,center=false)=>{const p=emit('IFCCARTESIANPOINT',center?'('+stepReal(-w/2)+','+stepReal(-h/2)+')':'(0.,0.)'),d=emit('IFCDIRECTION','(1.,0.)'),a=emit('IFCAXIS2PLACEMENT2D',ref(p)+','+ref(d));return emit('IFCRECTANGLEPROFILEDEF','.AREA.,$,'+ref(a)+','+stepReal(w)+','+stepReal(h));};
 const axisAt=(x:number,y:number,z:number,refDirection=xDir,axisDirection=zDir)=>{const p=emit('IFCCARTESIANPOINT','('+stepReal(x)+','+stepReal(y)+','+stepReal(z)+')');return emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(axisDirection)+','+ref(refDirection));};
 const shapeFromItems=(items:number[],representationType='SweptSolid')=>{const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','"+representationType+"',("+items.map(ref).join(',')+")");return emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');};
 const solidItem=(profile:number,axis:number,depth:number,dir=zDir)=>{return emit('IFCEXTRUDEDAREASOLID',ref(profile)+','+ref(axis)+','+ref(dir)+','+stepReal(depth));};
 const placeAt=(parent:number,x:number,y:number,z:number,rotation=0,verticalAxis=zDir)=>{const d=emit('IFCDIRECTION','('+stepReal(Math.cos(rotation))+','+stepReal(Math.sin(rotation))+',0.)'),axis=axisAt(x,y,z,d,verticalAxis);return emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));};
 const polygonCurve=(points:Point2D[],originPoint:Point2D)=>{
  const refs=points.map(p=>emit('IFCCARTESIANPOINT','('+stepReal(p.x-originPoint.x)+','+stepReal(p.y-originPoint.y)+')'));refs.push(refs[0]);
  return emit('IFCPOLYLINE','('+refs.map(ref).join(',')+')');
 };
 const polygonProfile=(outer:Point2D[],holes:Point2D[][]=[])=>{
  if(outer.length<3)throw new Error('IFC polygon needs at least three points.');
  const originPoint=outer[0],outerCurve=polygonCurve(outer,originPoint);
  if(!holes.length)return emit('IFCARBITRARYCLOSEDPROFILEDEF','.AREA.,$,'+ref(outerCurve));
  const inner=holes.filter(h=>h.length>=3).map(h=>ref(polygonCurve(h,originPoint)));
  return emit('IFCARBITRARYPROFILEDEFWITHVOIDS','.AREA.,$,'+ref(outerCurve)+',('+inner.join(',')+')');
 };
 const boxItem=(x:number,y:number,z:number,width:number,depth:number,height:number)=>{
  const profile=rectangle(width,depth,true),axis=axisAt(x,y,z);
  return solidItem(profile,axis,height);
 };

 // Walls are swept from a rectangle with the local vertical axis preserved.
 for(const w of project.walls){
  const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(w.levelId);
  if(len<1e-7||!parent)continue;
  const p=emit('IFCCARTESIANPOINT','('+stepReal(w.start.x)+','+stepReal(w.start.y)+',0.)');
  const horizontal=emit('IFCDIRECTION','('+stepReal(dx/len)+','+stepReal(dy/len)+',0.)'),normal=emit('IFCDIRECTION','('+stepReal(-dy/len)+','+stepReal(dx/len)+',0.)');
  const axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(normal)+','+ref(horizontal)),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));
  const profile=rectangle(len,w.height),localAxis=axisAt(0,0,0),item=solidItem(profile,localAxis,w.thickness),shape=shapeFromItems([item]);
  geom.set(w.id,{placement,shape});
 }
 // Columns and beams.
 for(const c of project.columns??[]){
  const parent=storeyPlacementRefs.get(c.levelId);if(!parent||c.height<=0)continue;
  const placement=placeAt(parent,c.position.x,c.position.y,0,c.rotation);let profile:number;
  if(c.shape==='circular'){
   const pp=emit('IFCCARTESIANPOINT','(0.,0.)'),pd=emit('IFCDIRECTION','(1.,0.)'),pa=emit('IFCAXIS2PLACEMENT2D',ref(pp)+','+ref(pd));
   profile=emit('IFCCIRCLEPROFILEDEF','.AREA.,$,'+ref(pa)+','+stepReal(c.width/2));
  }else profile=rectangle(c.width,c.depth);
  const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),c.height)]);geom.set(c.id,{placement,shape});
 }
 for(const b of project.beams??[]){
  const dx=b.end.x-b.start.x,dy=b.end.y-b.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(b.levelId);if(len<1e-7||!parent)continue;
  const placement=placeAt(parent,b.start.x,b.start.y,b.elevationOffset,Math.atan2(dy,dx));
  const shape=shapeFromItems([boxItem(len/2,0,-b.depth/2,len,b.width,b.depth)]);geom.set(b.id,{placement,shape});
 }
 // Slabs use closed polygon profiles and retain internal voids as profile holes.
 for(const slab of project.slabs??[]){
  const parent=storeyPlacementRefs.get(slab.levelId);if(!parent||slab.polygon.length<3||slab.thickness<=0)continue;
  try{
   const placement=placeAt(parent,slab.polygon[0].x,slab.polygon[0].y,-slab.thickness),profile=polygonProfile(slab.polygon,slab.holes??[]);
   const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),slab.thickness)]);geom.set(slab.id,{placement,shape});
  }catch(error){draft.warnings.push('Slab '+slab.id+' geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Room boundaries become preliminary IfcSpace volumes.
 for(const room of project.rooms){
  const parent=storeyPlacementRefs.get(room.levelId),level=project.levels.find(l=>l.id===room.levelId);if(!parent||room.polygon.length<3)continue;
  try{
   const placement=placeAt(parent,room.polygon[0].x,room.polygon[0].y,0),profile=polygonProfile(room.polygon);
   const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),level?.height??3)]);geom.set(room.id,{placement,shape});
  }catch(error){draft.warnings.push('Space '+room.id+' geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Furniture is exported as a bounding-envelope solid, not fabrication-level geometry.
 for(const furniture of project.furniture){
  const parent=storeyPlacementRefs.get(furniture.levelId);if(!parent||furniture.width<=0||furniture.depth<=0||furniture.height<=0)continue;
  const placement=placeAt(parent,furniture.position.x,furniture.position.y,0,furniture.rotation);
  const shape=shapeFromItems([boxItem(furniture.width/2,furniture.depth/2,0,furniture.width,furniture.depth,furniture.height)]);
  geom.set(furniture.id,{placement,shape});
 }
 // Straight stair flights are decomposed into a series of tread/riser solids.
 for(const stair of project.stairs??[]){
  const parent=storeyPlacementRefs.get(stair.levelId);if(!parent||stair.run<=0||stair.rise<=0||stair.risers<1)continue;
  const placement=placeAt(parent,stair.position.x,stair.position.y,0,stair.rotation),items:number[]=[];
  const tread=stair.run/stair.risers,riser=stair.rise/stair.risers,board=Math.min(.08,Math.max(.04,riser*.35));
  for(let i=0;i<stair.risers;i++){
   items.push(boxItem((i+.5)*tread,0,(i+1)*riser-board/2,tread,stair.width,board));
   if(i<stair.risers-1)items.push(boxItem((i+1)*tread-.025,0,i*riser+.025,.05,stair.width,Math.max(.02,riser-.05)));
  }
  geom.set(stair.id,{placement,shape:shapeFromItems(items)});
 }
 // Ramp is a sloped profile in local run/vertical coordinates, extruded across its width.
 for(const ramp of project.ramps??[]){
  const parent=storeyPlacementRefs.get(ramp.levelId);if(!parent||ramp.run<=0||ramp.width<=0||ramp.thickness<=0)continue;
  const rot=ramp.rotation,runAxis=emit('IFCDIRECTION','('+stepReal(Math.cos(rot))+','+stepReal(Math.sin(rot))+',0.)'),widthAxis=emit('IFCDIRECTION','('+stepReal(-Math.sin(rot))+','+stepReal(Math.cos(rot))+',0.)');
  const vertical=emit('IFCDIRECTION','(0.,0.,1.)'),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axisAt(ramp.position.x,ramp.position.y,0,widthAxis,runAxis)));
  const profilePoints:Point2D[]=[{x:0,y:0},{x:ramp.run,y:0},{x:ramp.run,y:ramp.rise+ramp.thickness},{x:0,y:ramp.thickness}];
  const profile=polygonProfile(profilePoints),item=solidItem(profile,axisAt(0,0,0,runAxis,vertical),ramp.width, widthAxis),shape=shapeFromItems([item]);
  geom.set(ramp.id,{placement,shape});
 }
 // Railing elements are modelled as posts and rails in one composite shape.
 for(const railing of project.railings??[]){
  const parent=storeyPlacementRefs.get(railing.levelId),dx=railing.end.x-railing.start.x,dy=railing.end.y-railing.start.y,len=Math.hypot(dx,dy);
  if(!parent||len<1e-6||railing.profileWidth<=0||railing.height<=0)continue;
  const placement=placeAt(parent,railing.start.x,railing.start.y,0,Math.atan2(dy,dx)),items:number[]=[],size=railing.profileWidth,posts=Math.max(2,Math.ceil(len/Math.max(size,railing.postSpacing))+1);
  for(let i=0;i<posts;i++)items.push(boxItem(len*i/(posts-1),0,railing.baseOffset,size,size,railing.height));
  for(const z of [railing.baseOffset+railing.height-size/2,railing.baseOffset+railing.height*.52])items.push(boxItem(len/2,0,z,len,size,size));
  geom.set(railing.id,{placement,shape:shapeFromItems(items)});
 }
 // MEP equipment and distribution runs use simplified coordination solids.
 for(const device of project.mepDevices??[]){
  const parent=storeyPlacementRefs.get(device.levelId);if(!parent||device.width<=0||device.depth<=0||device.height<=0)continue;
  const placement=placeAt(parent,device.position.x,device.position.y,device.elevation,device.rotation);
  const shape=shapeFromItems([solidItem(rectangle(device.width,device.depth,true),axisAt(0,0,0),device.height)]);
  geom.set(device.id,{placement,shape});
 }
 for(const run of project.mepRuns??[]){
  const parent=storeyPlacementRefs.get(run.levelId),dx=run.end.x-run.start.x,dy=run.end.y-run.start.y,len=Math.hypot(dx,dy);
  if(!parent||len<=1e-6||run.width<=0||run.height<=0)continue;
  const rotation=Math.atan2(dy,dx),placement=placeAt(parent,run.start.x,run.start.y,run.elevation,rotation);
  let item:number;
  if(run.kind==='pipe'&&run.diameter&&run.diameter>0){
   const center=emit('IFCCARTESIANPOINT','(0.,0.)'),direction=emit('IFCDIRECTION','(1.,0.)'),axis2=emit('IFCAXIS2PLACEMENT2D',ref(center)+','+ref(direction));
   const profile=emit('IFCCIRCLEPROFILEDEF','.AREA.,$,'+ref(axis2)+','+stepReal(run.diameter/2));
   item=solidItem(profile,axisAt(len/2,0,0),len);
  }else item=boxItem(len/2,0,0,len,run.width,run.height);
  geom.set(run.id,{placement,shape:shapeFromItems([item])});
 }
 // Hosted door/window openings are local cuts/fills; relationship semantics are emitted below.
 for(const opening of project.openings){
  const wall=project.walls.find(item=>item.id===opening.wallId),wallGeom=wall?geom.get(wall.id):undefined;
  if(!wall||!wallGeom||opening.width<=0||opening.height<=0)continue;
  const originOnWall=axisAt(opening.offset-opening.width/2,opening.sill,-wall.thickness/2),voidPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(originOnWall));
  const profile=rectangle(opening.width,opening.height),voidShape=shapeFromItems([solidItem(profile,axisAt(0,0,0),wall.thickness+.04)]);
  geom.set(opening.id+'-void',{placement:voidPlacement,shape:voidShape});
  const fillPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(originOnWall)),fillShape=shapeFromItems([solidItem(profile,axisAt(0,0,0),.04)]);
  geom.set(opening.id,{placement:fillPlacement,shape:fillShape});
 }
 // Roof surface facets are tessellated IFC4 geometry (open surface, not a watertight roof solid).
 for(const roof of project.roofs??[]){
  const parent=storeyPlacementRefs.get(roof.levelId);if(!parent||(roof.form!=='gable'&&roof.form!=='hip'))continue;
  try{
   const generated=buildMultiPlaneRoof({id:roof.id,outline:roof.polygon,form:roof.form,ridgeAxis:roof.ridgeAxis??'x',eaveElevation:roof.elevationOffset,pitchDegrees:roof.pitchDegrees,thickness:roof.thickness,overhang:roof.overhang??0});
   const coordinates:number[][]=[],triangles:number[][]=[];
   for(const plane of generated.planes){
    const base=coordinates.length;
    for(const point of plane.points)coordinates.push([point.x,point.y,point.z]);
    for(let i=1;i<plane.points.length-1;i++)triangles.push([base+1,base+i+1,base+i+2]);
   }
   if(!triangles.length)continue;
   const pointList=emit('IFCCARTESIANPOINTLIST3D','('+coordinates.map(point=>'('+point.map(stepReal).join(',')+')').join(',')+')');
   const faceSet=emit('IFCTRIANGULATEDFACESET',ref(pointList)+',$,.F.,('+triangles.map(face=>'('+face.join(',')+')').join(',')+'),$');
   const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','Tessellation',("+ref(faceSet)+")"),shape=emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');
   const placement=placeAt(parent,0,0,0);geom.set(roof.id,{placement,shape});
  }catch(error){draft.warnings.push('Roof '+roof.id+' geometry skipped: '+(error instanceof Error?error.message:'unsupported footprint'));}
 }

 const elementRefs=new Map<string,number>();
 for(const e of draft.elements){
  const g=geom.get(e.sourceId),args=guid(e.sourceId)+',$,'+stepString(e.name)+',$,$,'+(g?ref(g.placement):'$')+','+(g?ref(g.shape):'$')+',$';
  const id=emit(e.entityType.toUpperCase(),args);elementRefs.set(e.globalId,id);
 }
 const grouped=new Map<string,number[]>();
 for(const e of draft.elements){
  const storey=storeyRefs.get(e.storeyId??''),item=elementRefs.get(e.globalId);
  if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);
 }
 for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid(project.id+'-contains-'+level)+',$,'+stepString('Storey elements')+',$,('+items.map(ref).join(',')+'),'+ref(storeyRefs.get(level)!));
 for(const rel of draft.relationships){
  const a=elementRefs.get(rel.relatingId),b=elementRefs.get(rel.relatedId);if(!a||!b)continue;
  if(rel.type==='IfcRelVoidsElement')emit('IFCRELVOIDSELEMENT',guid(project.id+'-void-'+rel.relatedId)+',$,'+stepString('Hosted opening')+',$,'+ref(a)+','+ref(b));
  else if(rel.type==='IfcRelFillsElement')emit('IFCRELFILLSELEMENT',guid(project.id+'-fill-'+rel.relatedId)+',$,'+stepString('Opening fill')+',$,'+ref(a)+','+ref(b));
 }
 for(const e of draft.elements)for(const set of e.propertySets){
  const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',stepString(p.name)+',$,'+valueStep(p.value)+',$'));
  const pset=emit('IFCPROPERTYSET',guid(e.sourceId+'-'+set.name)+',$,'+stepString(set.name)+',$,('+props.map(ref).join(',')+')'),obj=elementRefs.get(e.globalId);
  if(obj)emit('IFCRELDEFINESBYPROPERTIES',guid(e.sourceId+'-pset-'+set.name)+',$,'+stepString('Element properties')+',$,('+ref(obj)+'),'+ref(pset));
 }
 const header=['ISO-10303-21;','HEADER;',"FILE_DESCRIPTION(('Architect AI BIM Studio IFC4 exchange; geometry coverage is provisional and unvalidated'),'2;1');","FILE_NAME("+stepString(project.name+'.ifc')+",'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');","FILE_SCHEMA(('IFC4'));",'ENDSEC;','DATA;'];
 return header.concat(lines,'ENDSEC;','END-ISO-10303-21;').join('\n');
}
;return 'IFCLABEL('+stepString(v)+')';}
export function buildIfcExchangeDraft(project:Project):IfcExchangeDraft{
 const warnings:string[]=[],storeys:IfcEntityDraft[]=project.levels.map(l=>({globalId:l.id,entityType:'IfcBuildingStorey',name:l.name,sourceId:l.id,propertySets:[]})),elements:IfcEntityDraft[]=[],relationships:IfcExchangeDraft['relationships']=[];
 const add=(e:IfcEntityDraft)=>{elements.push(e);if(e.storeyId&&storeys.some(s=>s.sourceId===e.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:e.storeyId,relatedId:e.globalId});else warnings.push('Element '+e.name+' has no resolvable storey.');};
 project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
 project.openings.forEach(o=>{const sid=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void',fillType=o.kind==='door'?'IfcDoor':'IfcWindow',props=[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}];add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId:sid,propertySets:[{name:'Pset_OpeningElementCommon',properties:props}]});add({globalId:o.id,entityType:fillType,name:o.id,sourceId:o.id,storeyId:sid,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:props}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId},{type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push('Opening '+o.id+' has no host wall.');});
 (project.mepDevices??[]).forEach(d=>add({globalId:d.id,entityType:'IfcDistributionElement',name:d.name,sourceId:d.id,storeyId:d.levelId,propertySets:[{name:'Pset_DistributionElementCommon',properties:[{name:'System',value:d.system},{name:'Kind',value:d.kind},{name:'OverallWidth',value:d.width},{name:'OverallDepth',value:d.depth},{name:'OverallHeight',value:d.height},{name:'Elevation',value:d.elevation},{name:'FlowRate',value:d.flowRate??0},{name:'ElectricalLoad',value:d.electricalLoad??0}]}]}));
 (project.mepRuns??[]).forEach(r=>add({globalId:r.id,entityType:'IfcFlowSegment',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_DistributionFlowElementCommon',properties:[{name:'System',value:r.system},{name:'Kind',value:r.kind},{name:'RunLength',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)},{name:'Width',value:r.width},{name:'Height',value:r.height},{name:'Diameter',value:r.diameter??0},{name:'Elevation',value:r.elevation},{name:'InsulationThickness',value:r.insulationThickness??0}]}]}));
 (project.slabs??[]).forEach(s=>add({globalId:s.id,entityType:'IfcSlab',name:s.name,sourceId:s.id,storeyId:s.levelId,propertySets:[{name:'Pset_SlabCommon',properties:[{name:'Thickness',value:s.thickness},{name:'GrossArea',value:areaOf(s.polygon)} ,...(s.properties??[])]}]}));
 project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
 project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
 (project.columns??[]).forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
 (project.beams??[]).forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
 (project.stairs??[]).forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers}]}]}));
 (project.ramps??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:r.rise>0?r.run/r.rise:0},{name:'SlabThickness',value:r.thickness}]}]}));
 (project.railings??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
 (project.roofs??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:areaOf(r.polygon)},{name:'Form',value:r.form??'single-plane'}]}]}));
 return{format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}

/**
 * IFC4 STEP exchange prototype.
 * Walls, columns, beams, slabs, rooms, furniture, stairs, ramps, railings, openings
 * and gable/hip roof faces receive preliminary geometry. It must pass an independent
 * IFC4 schema validator before production coordination use.
 */
export function exportIfc4Step(project:Project):string{
 const draft=buildIfcExchangeDraft(project),lines:string[]=[];let next=1;
 const emit=(entity:string,args:string)=>{const id=next++;lines.push('#'+id+'='+entity+'('+args+');');return id;};
 const ref=(id:number)=>'#'+id,guid=(id:string)=>stepString(stepGuid(id));
 const origin=emit('IFCCARTESIANPOINT','(0.,0.,0.)'),zDir=emit('IFCDIRECTION','(0.,0.,1.)'),xDir=emit('IFCDIRECTION','(1.,0.,0.)');
 const worldAxis=emit('IFCAXIS2PLACEMENT3D',ref(origin)+','+ref(zDir)+','+ref(xDir)),context=emit('IFCGEOMETRICREPRESENTATIONCONTEXT',"$,'Model',3,1.E-5,"+ref(worldAxis)+",$");
 const bodyContext=emit('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',"'Body','Model',*,*,*,*,"+ref(context)+",$,.MODEL_VIEW.,$");
 const lengthUnit=emit('IFCSIUNIT','*,.LENGTHUNIT.,$,.METRE.'),areaUnit=emit('IFCSIUNIT','*,.AREAUNIT.,$,.SQUARE_METRE.'),volumeUnit=emit('IFCSIUNIT','*,.VOLUMEUNIT.,$,.CUBIC_METRE.'),unitAssignment=emit('IFCUNITASSIGNMENT','('+[lengthUnit,areaUnit,volumeUnit].map(ref).join(',')+')');
 const projectRef=emit('IFCPROJECT',guid(project.id)+',$,'+stepString(project.name)+',$,$,$,$,('+ref(context)+'),'+ref(unitAssignment));
 const worldPlacement=emit('IFCLOCALPLACEMENT','$,'+ref(worldAxis)),sitePlacement=emit('IFCLOCALPLACEMENT',ref(worldPlacement)+','+ref(worldAxis)),buildingPlacement=emit('IFCLOCALPLACEMENT',ref(sitePlacement)+','+ref(worldAxis));
 const siteRef=emit('IFCSITE',guid(project.id+'-site')+',$,'+stepString('Site')+',$,$,'+ref(sitePlacement)+',$,$,.ELEMENT.,$,$,$,$,$');
 const buildingRef=emit('IFCBUILDING',guid(project.id+'-building')+',$,'+stepString(project.name)+',$,$,'+ref(buildingPlacement)+',$,$,.ELEMENT.,$,$,$');
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-site')+',$,'+stepString('Project site')+',$,'+ref(projectRef)+',('+ref(siteRef)+')');
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-building')+',$,'+stepString('Site building')+',$,'+ref(siteRef)+',('+ref(buildingRef)+')');
 const storeyRefs=new Map<string,number>(),storeyPlacementRefs=new Map<string,number>();
 for(const st of draft.storeys){const elev=project.levels.find(l=>l.id===st.sourceId)?.elevation??0,p=emit('IFCCARTESIANPOINT','(0.,0.,'+stepReal(elev)+')'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(zDir)+','+ref(xDir)),placement=emit('IFCLOCALPLACEMENT',ref(buildingPlacement)+','+ref(axis)),storey=emit('IFCBUILDINGSTOREY',guid(st.sourceId)+',$,'+stepString(st.name)+',$,$,'+ref(placement)+',$,$,.ELEMENT.,'+stepReal(elev));storeyRefs.set(st.sourceId,storey);storeyPlacementRefs.set(st.sourceId,placement);}
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-storeys')+',$,'+stepString('Building storeys')+',$,'+ref(buildingRef)+',('+Array.from(storeyRefs.values()).map(ref).join(',')+')');

 const geom=new Map<string,{placement:number;shape:number}>();
 const rectangle=(w:number,h:number,center=false)=>{const p=emit('IFCCARTESIANPOINT',center?'('+stepReal(-w/2)+','+stepReal(-h/2)+')':'(0.,0.)'),d=emit('IFCDIRECTION','(1.,0.)'),a=emit('IFCAXIS2PLACEMENT2D',ref(p)+','+ref(d));return emit('IFCRECTANGLEPROFILEDEF','.AREA.,$,'+ref(a)+','+stepReal(w)+','+stepReal(h));};
 const axisAt=(x:number,y:number,z:number,refDirection=xDir,axisDirection=zDir)=>{const p=emit('IFCCARTESIANPOINT','('+stepReal(x)+','+stepReal(y)+','+stepReal(z)+')');return emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(axisDirection)+','+ref(refDirection));};
 const shapeFromItems=(items:number[],representationType='SweptSolid')=>{const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','"+representationType+"',("+items.map(ref).join(',')+")");return emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');};
 const solidItem=(profile:number,axis:number,depth:number,dir=zDir)=>{return emit('IFCEXTRUDEDAREASOLID',ref(profile)+','+ref(axis)+','+ref(dir)+','+stepReal(depth));};
 const placeAt=(parent:number,x:number,y:number,z:number,rotation=0,verticalAxis=zDir)=>{const d=emit('IFCDIRECTION','('+stepReal(Math.cos(rotation))+','+stepReal(Math.sin(rotation))+',0.)'),axis=axisAt(x,y,z,d,verticalAxis);return emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));};
 const polygonCurve=(points:Point2D[],originPoint:Point2D)=>{
  const refs=points.map(p=>emit('IFCCARTESIANPOINT','('+stepReal(p.x-originPoint.x)+','+stepReal(p.y-originPoint.y)+')'));refs.push(refs[0]);
  return emit('IFCPOLYLINE','('+refs.map(ref).join(',')+')');
 };
 const polygonProfile=(outer:Point2D[],holes:Point2D[][]=[])=>{
  if(outer.length<3)throw new Error('IFC polygon needs at least three points.');
  const originPoint=outer[0],outerCurve=polygonCurve(outer,originPoint);
  if(!holes.length)return emit('IFCARBITRARYCLOSEDPROFILEDEF','.AREA.,$,'+ref(outerCurve));
  const inner=holes.filter(h=>h.length>=3).map(h=>ref(polygonCurve(h,originPoint)));
  return emit('IFCARBITRARYPROFILEDEFWITHVOIDS','.AREA.,$,'+ref(outerCurve)+',('+inner.join(',')+')');
 };
 const boxItem=(x:number,y:number,z:number,width:number,depth:number,height:number)=>{
  const profile=rectangle(width,depth,true),axis=axisAt(x,y,z);
  return solidItem(profile,axis,height);
 };

 // Walls are swept from a rectangle with the local vertical axis preserved.
 for(const w of project.walls){
  const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(w.levelId);
  if(len<1e-7||!parent)continue;
  const p=emit('IFCCARTESIANPOINT','('+stepReal(w.start.x)+','+stepReal(w.start.y)+',0.)');
  const horizontal=emit('IFCDIRECTION','('+stepReal(dx/len)+','+stepReal(dy/len)+',0.)'),normal=emit('IFCDIRECTION','('+stepReal(-dy/len)+','+stepReal(dx/len)+',0.)');
  const axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(normal)+','+ref(horizontal)),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));
  const profile=rectangle(len,w.height),localAxis=axisAt(0,0,0),item=solidItem(profile,localAxis,w.thickness),shape=shapeFromItems([item]);
  geom.set(w.id,{placement,shape});
 }
 // Columns and beams.
 for(const c of project.columns??[]){
  const parent=storeyPlacementRefs.get(c.levelId);if(!parent||c.height<=0)continue;
  const placement=placeAt(parent,c.position.x,c.position.y,0,c.rotation);let profile:number;
  if(c.shape==='circular'){
   const pp=emit('IFCCARTESIANPOINT','(0.,0.)'),pd=emit('IFCDIRECTION','(1.,0.)'),pa=emit('IFCAXIS2PLACEMENT2D',ref(pp)+','+ref(pd));
   profile=emit('IFCCIRCLEPROFILEDEF','.AREA.,$,'+ref(pa)+','+stepReal(c.width/2));
  }else profile=rectangle(c.width,c.depth);
  const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),c.height)]);geom.set(c.id,{placement,shape});
 }
 for(const b of project.beams??[]){
  const dx=b.end.x-b.start.x,dy=b.end.y-b.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(b.levelId);if(len<1e-7||!parent)continue;
  const placement=placeAt(parent,b.start.x,b.start.y,b.elevationOffset,Math.atan2(dy,dx));
  const shape=shapeFromItems([boxItem(len/2,0,-b.depth/2,len,b.width,b.depth)]);geom.set(b.id,{placement,shape});
 }
 // Slabs use closed polygon profiles and retain internal voids as profile holes.
 for(const slab of project.slabs??[]){
  const parent=storeyPlacementRefs.get(slab.levelId);if(!parent||slab.polygon.length<3||slab.thickness<=0)continue;
  try{
   const placement=placeAt(parent,slab.polygon[0].x,slab.polygon[0].y,-slab.thickness),profile=polygonProfile(slab.polygon,slab.holes??[]);
   const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),slab.thickness)]);geom.set(slab.id,{placement,shape});
  }catch(error){draft.warnings.push('Slab '+slab.id+' geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Room boundaries become preliminary IfcSpace volumes.
 for(const room of project.rooms){
  const parent=storeyPlacementRefs.get(room.levelId),level=project.levels.find(l=>l.id===room.levelId);if(!parent||room.polygon.length<3)continue;
  try{
   const placement=placeAt(parent,room.polygon[0].x,room.polygon[0].y,0),profile=polygonProfile(room.polygon);
   const shape=shapeFromItems([solidItem(profile,axisAt(0,0,0),level?.height??3)]);geom.set(room.id,{placement,shape});
  }catch(error){draft.warnings.push('Space '+room.id+' geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Furniture is exported as a bounding-envelope solid, not fabrication-level geometry.
 for(const furniture of project.furniture){
  const parent=storeyPlacementRefs.get(furniture.levelId);if(!parent||furniture.width<=0||furniture.depth<=0||furniture.height<=0)continue;
  const placement=placeAt(parent,furniture.position.x,furniture.position.y,0,furniture.rotation);
  const shape=shapeFromItems([boxItem(furniture.width/2,furniture.depth/2,0,furniture.width,furniture.depth,furniture.height)]);
  geom.set(furniture.id,{placement,shape});
 }
 // Straight stair flights are decomposed into a series of tread/riser solids.
 for(const stair of project.stairs??[]){
  const parent=storeyPlacementRefs.get(stair.levelId);if(!parent||stair.run<=0||stair.rise<=0||stair.risers<1)continue;
  const placement=placeAt(parent,stair.position.x,stair.position.y,0,stair.rotation),items:number[]=[];
  const tread=stair.run/stair.risers,riser=stair.rise/stair.risers,board=Math.min(.08,Math.max(.04,riser*.35));
  for(let i=0;i<stair.risers;i++){
   items.push(boxItem((i+.5)*tread,0,(i+1)*riser-board/2,tread,stair.width,board));
   if(i<stair.risers-1)items.push(boxItem((i+1)*tread-.025,0,i*riser+.025,.05,stair.width,Math.max(.02,riser-.05)));
  }
  geom.set(stair.id,{placement,shape:shapeFromItems(items)});
 }
 // Ramp is a sloped profile in local run/vertical coordinates, extruded across its width.
 for(const ramp of project.ramps??[]){
  const parent=storeyPlacementRefs.get(ramp.levelId);if(!parent||ramp.run<=0||ramp.width<=0||ramp.thickness<=0)continue;
  const rot=ramp.rotation,runAxis=emit('IFCDIRECTION','('+stepReal(Math.cos(rot))+','+stepReal(Math.sin(rot))+',0.)'),widthAxis=emit('IFCDIRECTION','('+stepReal(-Math.sin(rot))+','+stepReal(Math.cos(rot))+',0.)');
  const vertical=emit('IFCDIRECTION','(0.,0.,1.)'),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axisAt(ramp.position.x,ramp.position.y,0,widthAxis,runAxis)));
  const profilePoints:Point2D[]=[{x:0,y:0},{x:ramp.run,y:0},{x:ramp.run,y:ramp.rise+ramp.thickness},{x:0,y:ramp.thickness}];
  const profile=polygonProfile(profilePoints),item=solidItem(profile,axisAt(0,0,0,runAxis,vertical),ramp.width, widthAxis),shape=shapeFromItems([item]);
  geom.set(ramp.id,{placement,shape});
 }
 // Railing elements are modelled as posts and rails in one composite shape.
 for(const railing of project.railings??[]){
  const parent=storeyPlacementRefs.get(railing.levelId),dx=railing.end.x-railing.start.x,dy=railing.end.y-railing.start.y,len=Math.hypot(dx,dy);
  if(!parent||len<1e-6||railing.profileWidth<=0||railing.height<=0)continue;
  const placement=placeAt(parent,railing.start.x,railing.start.y,0,Math.atan2(dy,dx)),items:number[]=[],size=railing.profileWidth,posts=Math.max(2,Math.ceil(len/Math.max(size,railing.postSpacing))+1);
  for(let i=0;i<posts;i++)items.push(boxItem(len*i/(posts-1),0,railing.baseOffset,size,size,railing.height));
  for(const z of [railing.baseOffset+railing.height-size/2,railing.baseOffset+railing.height*.52])items.push(boxItem(len/2,0,z,len,size,size));
  geom.set(railing.id,{placement,shape:shapeFromItems(items)});
 }
 // MEP equipment and distribution runs use simplified coordination solids.
 for(const device of project.mepDevices??[]){
  const parent=storeyPlacementRefs.get(device.levelId);if(!parent||device.width<=0||device.depth<=0||device.height<=0)continue;
  const placement=placeAt(parent,device.position.x,device.position.y,device.elevation,device.rotation);
  const shape=shapeFromItems([solidItem(rectangle(device.width,device.depth,true),axisAt(0,0,0),device.height)]);
  geom.set(device.id,{placement,shape});
 }
 for(const run of project.mepRuns??[]){
  const parent=storeyPlacementRefs.get(run.levelId),dx=run.end.x-run.start.x,dy=run.end.y-run.start.y,len=Math.hypot(dx,dy);
  if(!parent||len<=1e-6||run.width<=0||run.height<=0)continue;
  const rotation=Math.atan2(dy,dx),placement=placeAt(parent,run.start.x,run.start.y,run.elevation,rotation);
  let item:number;
  if(run.kind==='pipe'&&run.diameter&&run.diameter>0){
   const center=emit('IFCCARTESIANPOINT','(0.,0.)'),direction=emit('IFCDIRECTION','(1.,0.)'),axis2=emit('IFCAXIS2PLACEMENT2D',ref(center)+','+ref(direction));
   const profile=emit('IFCCIRCLEPROFILEDEF','.AREA.,$,'+ref(axis2)+','+stepReal(run.diameter/2));
   item=solidItem(profile,axisAt(len/2,0,0),len);
  }else item=boxItem(len/2,0,0,len,run.width,run.height);
  geom.set(run.id,{placement,shape:shapeFromItems([item])});
 }
 // Hosted door/window openings are local cuts/fills; relationship semantics are emitted below.
 for(const opening of project.openings){
  const wall=project.walls.find(item=>item.id===opening.wallId),wallGeom=wall?geom.get(wall.id):undefined;
  if(!wall||!wallGeom||opening.width<=0||opening.height<=0)continue;
  const originOnWall=axisAt(opening.offset-opening.width/2,opening.sill,-wall.thickness/2),voidPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(originOnWall));
  const profile=rectangle(opening.width,opening.height),voidShape=shapeFromItems([solidItem(profile,axisAt(0,0,0),wall.thickness+.04)]);
  geom.set(opening.id+'-void',{placement:voidPlacement,shape:voidShape});
  const fillPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(originOnWall)),fillShape=shapeFromItems([solidItem(profile,axisAt(0,0,0),.04)]);
  geom.set(opening.id,{placement:fillPlacement,shape:fillShape});
 }
 // Roof surface facets are tessellated IFC4 geometry (open surface, not a watertight roof solid).
 for(const roof of project.roofs??[]){
  const parent=storeyPlacementRefs.get(roof.levelId);if(!parent||(roof.form!=='gable'&&roof.form!=='hip'))continue;
  try{
   const generated=buildMultiPlaneRoof({id:roof.id,outline:roof.polygon,form:roof.form,ridgeAxis:roof.ridgeAxis??'x',eaveElevation:roof.elevationOffset,pitchDegrees:roof.pitchDegrees,thickness:roof.thickness,overhang:roof.overhang??0});
   const coordinates:number[][]=[],triangles:number[][]=[];
   for(const plane of generated.planes){
    const base=coordinates.length;
    for(const point of plane.points)coordinates.push([point.x,point.y,point.z]);
    for(let i=1;i<plane.points.length-1;i++)triangles.push([base+1,base+i+1,base+i+2]);
   }
   if(!triangles.length)continue;
   const pointList=emit('IFCCARTESIANPOINTLIST3D','('+coordinates.map(point=>'('+point.map(stepReal).join(',')+')').join(',')+')');
   const faceSet=emit('IFCTRIANGULATEDFACESET',ref(pointList)+',$,.F.,('+triangles.map(face=>'('+face.join(',')+')').join(',')+'),$');
   const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','Tessellation',("+ref(faceSet)+")"),shape=emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');
   const placement=placeAt(parent,0,0,0);geom.set(roof.id,{placement,shape});
  }catch(error){draft.warnings.push('Roof '+roof.id+' geometry skipped: '+(error instanceof Error?error.message:'unsupported footprint'));}
 }

 const elementRefs=new Map<string,number>();
 for(const e of draft.elements){
  const g=geom.get(e.sourceId),args=guid(e.sourceId)+',$,'+stepString(e.name)+',$,$,'+(g?ref(g.placement):'$')+','+(g?ref(g.shape):'$')+',$';
  const id=emit(e.entityType.toUpperCase(),args);elementRefs.set(e.globalId,id);
 }
 const grouped=new Map<string,number[]>();
 for(const e of draft.elements){
  const storey=storeyRefs.get(e.storeyId??''),item=elementRefs.get(e.globalId);
  if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);
 }
 for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid(project.id+'-contains-'+level)+',$,'+stepString('Storey elements')+',$,('+items.map(ref).join(',')+'),'+ref(storeyRefs.get(level)!));
 for(const rel of draft.relationships){
  const a=elementRefs.get(rel.relatingId),b=elementRefs.get(rel.relatedId);if(!a||!b)continue;
  if(rel.type==='IfcRelVoidsElement')emit('IFCRELVOIDSELEMENT',guid(project.id+'-void-'+rel.relatedId)+',$,'+stepString('Hosted opening')+',$,'+ref(a)+','+ref(b));
  else if(rel.type==='IfcRelFillsElement')emit('IFCRELFILLSELEMENT',guid(project.id+'-fill-'+rel.relatedId)+',$,'+stepString('Opening fill')+',$,'+ref(a)+','+ref(b));
 }
 for(const e of draft.elements)for(const set of e.propertySets){
  const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',stepString(p.name)+',$,'+valueStep(p.value)+',$'));
  const pset=emit('IFCPROPERTYSET',guid(e.sourceId+'-'+set.name)+',$,'+stepString(set.name)+',$,('+props.map(ref).join(',')+')'),obj=elementRefs.get(e.globalId);
  if(obj)emit('IFCRELDEFINESBYPROPERTIES',guid(e.sourceId+'-pset-'+set.name)+',$,'+stepString('Element properties')+',$,('+ref(obj)+'),'+ref(pset));
 }
 const header=['ISO-10303-21;','HEADER;',"FILE_DESCRIPTION(('Architect AI BIM Studio IFC4 exchange; geometry coverage is provisional and unvalidated'),'2;1');","FILE_NAME("+stepString(project.name+'.ifc')+",'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');","FILE_SCHEMA(('IFC4'));",'ENDSEC;','DATA;'];
 return header.concat(lines,'ENDSEC;','END-ISO-10303-21;').join('\n');
}
