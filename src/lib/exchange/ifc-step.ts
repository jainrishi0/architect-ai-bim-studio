import type { Project, BIMProperty } from '../model/types';
import { buildMultiPlaneRoof } from '../geometry/multi-plane-roofs';

export type IfcEntityType = 'IfcBuildingStorey' | 'IfcWall' | 'IfcOpeningElement' | 'IfcDoor' | 'IfcWindow' | 'IfcSpace' | 'IfcFurnishingElement' | 'IfcColumn' | 'IfcBeam' | 'IfcStairFlight' | 'IfcRamp' | 'IfcRailing' | 'IfcRoof';
export interface IfcPropertySetDraft { name: string; properties: BIMProperty[]; }
export interface IfcEntityDraft { globalId:string; entityType:IfcEntityType; name:string; sourceId:string; storeyId?:string; propertySets:IfcPropertySetDraft[]; }
export interface IfcExchangeDraft {
  format:'IFC4-DRAFT-MAPPING'; projectId:string; projectName:string;
  storeys:IfcEntityDraft[]; elements:IfcEntityDraft[];
  relationships:{type:'IfcRelContainedInSpatialStructure'|'IfcRelVoidsElement'|'IfcRelFillsElement';relatingId:string;relatedId:string}[];
  warnings:string[];
}
function areaOf(p:{x:number;y:number}[]):number{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y;}return Math.abs(a)/2;}
function stepString(v:string):string{return "'"+v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/'/g,"''")+"'";}
function stepGuid(v:string):string{const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';let a=0xcbf29ce484222325n,b=0x84222325cbf29ce4n;for(const c of v){const n=BigInt(c.codePointAt(0)!);a=((a^n)*0x100000001b3n)&0xffffffffffffffffn;b=((b^(n+1n))*0x100000001b3n)&0xffffffffffffffffn;}let n=(a<<64n)|b,out='';for(let i=0;i<22;i++){out=chars[Number(n&63n)]+out;n>>=6n;}return out;}
function valueStep(v:string|number|boolean):string{if(typeof v==='boolean')return v?'.T.':'.F.';if(typeof v==='number')return Number.isFinite(v)?String(v):'$';return stepString(v);}
export function buildIfcExchangeDraft(project:Project):IfcExchangeDraft{
 const warnings:string[]=[],storeys:IfcEntityDraft[]=project.levels.map(l=>({globalId:l.id,entityType:'IfcBuildingStorey',name:l.name,sourceId:l.id,propertySets:[]})),elements:IfcEntityDraft[]=[],relationships:IfcExchangeDraft['relationships']=[];
 const add=(e:IfcEntityDraft)=>{elements.push(e);if(e.storeyId&&storeys.some(s=>s.sourceId===e.storeyId))relationships.push({type:'IfcRelContainedInSpatialStructure',relatingId:e.storeyId,relatedId:e.globalId});else warnings.push('Element '+e.name+' has no resolvable storey.');};
 project.walls.forEach(w=>add({globalId:w.id,entityType:'IfcWall',name:w.id,sourceId:w.id,storeyId:w.levelId,propertySets:[{name:'Pset_WallCommon',properties:[{name:'IsExternal',value:false},...(w.properties??[])]}]}));
 project.openings.forEach(o=>{const sid=project.walls.find(w=>w.id===o.wallId)?.levelId,voidId=o.id+'-void',fillType=o.kind==='door'?'IfcDoor':'IfcWindow',props=[{name:'Width',value:o.width,unit:'project length'},{name:'Height',value:o.height,unit:'project length'},{name:'SillHeight',value:o.sill,unit:'project length'}];add({globalId:voidId,entityType:'IfcOpeningElement',name:'Opening '+o.id,sourceId:voidId,storeyId:sid,propertySets:[{name:'Pset_OpeningElementCommon',properties:props}]});add({globalId:o.id,entityType:fillType,name:o.id,sourceId:o.id,storeyId:sid,propertySets:[{name:o.kind==='door'?'Pset_DoorCommon':'Pset_WindowCommon',properties:props}]});if(project.walls.some(w=>w.id===o.wallId)){relationships.push({type:'IfcRelVoidsElement',relatingId:o.wallId,relatedId:voidId},{type:'IfcRelFillsElement',relatingId:voidId,relatedId:o.id});}else warnings.push('Opening '+o.id+' has no host wall.');});
 project.rooms.forEach(r=>add({globalId:r.id,entityType:'IfcSpace',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_SpaceCommon',properties:[{name:'GrossFloorArea',value:r.area,unit:'project area'},...(r.properties??[])]}]}));
 project.furniture.forEach(f=>add({globalId:f.id,entityType:'IfcFurnishingElement',name:f.kind,sourceId:f.id,storeyId:f.levelId,propertySets:[{name:'Pset_Furniture',properties:[{name:'OverallWidth',value:f.width},{name:'OverallDepth',value:f.depth},{name:'OverallHeight',value:f.height}]}]}));
 (project.columns??[]).forEach(c=>add({globalId:c.id,entityType:'IfcColumn',name:c.id,sourceId:c.id,storeyId:c.levelId,propertySets:[{name:'Pset_ColumnCommon',properties:[{name:'Shape',value:c.shape},{name:'Width',value:c.width},{name:'Depth',value:c.depth},{name:'Height',value:c.height}]}]}));
 (project.beams??[]).forEach(b=>add({globalId:b.id,entityType:'IfcBeam',name:b.id,sourceId:b.id,storeyId:b.levelId,propertySets:[{name:'Pset_BeamCommon',properties:[{name:'Span',value:Math.hypot(b.end.x-b.start.x,b.end.y-b.start.y)},{name:'Width',value:b.width},{name:'Depth',value:b.depth},{name:'ElevationOffset',value:b.elevationOffset}]}]}));
 (project.stairs??[]).forEach(st=>add({globalId:st.id,entityType:'IfcStairFlight',name:st.id,sourceId:st.id,storeyId:st.levelId,propertySets:[{name:'Pset_StairFlightCommon',properties:[{name:'OverallWidth',value:st.width},{name:'RunLength',value:st.run},{name:'TotalRise',value:st.rise},{name:'NumberOfRisers',value:st.risers}]}]}));
 (project.ramps??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRamp',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RampCommon',properties:[{name:'OverallWidth',value:r.width},{name:'RunLength',value:r.run},{name:'TotalRise',value:r.rise},{name:'SlopeRatio',value:r.rise>0?r.run/r.rise:0},{name:'SlabThickness',value:r.thickness}]}]}));
 (project.railings??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRailing',name:r.id,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RailingCommon',properties:[{name:'OverallHeight',value:r.height},{name:'ProfileWidth',value:r.profileWidth},{name:'PostSpacing',value:r.postSpacing},{name:'Length',value:Math.hypot(r.end.x-r.start.x,r.end.y-r.start.y)}]}]}));
 (project.roofs??[]).forEach(r=>add({globalId:r.id,entityType:'IfcRoof',name:r.name,sourceId:r.id,storeyId:r.levelId,propertySets:[{name:'Pset_RoofCommon',properties:[{name:'PitchAngle',value:r.pitchDegrees},{name:'Thickness',value:r.thickness},{name:'PlanArea',value:areaOf(r.polygon)}]}]}));
 return{format:'IFC4-DRAFT-MAPPING',projectId:project.id,projectName:project.name,storeys,elements,relationships,warnings};
}
/** Semantic IFC4 STEP writer with metre units and swept-solid geometry for walls, columns and beams. */
export function exportIfc4Step(project:Project):string{
 const draft=buildIfcExchangeDraft(project),lines:string[]=[];let next=1;
 const emit=(entity:string,args:string)=>{const id=next++;lines.push('#'+id+'='+entity+'('+args+');');return id;},ref=(id:number)=>'#'+id,guid=(id:string)=>stepString(stepGuid(id));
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
 for(const st of draft.storeys){const elev=project.levels.find(l=>l.id===st.sourceId)?.elevation??0,p=emit('IFCCARTESIANPOINT','(0.,0.,'+elev+')'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(zDir)+','+ref(xDir)),placement=emit('IFCLOCALPLACEMENT',ref(buildingPlacement)+','+ref(axis)),storey=emit('IFCBUILDINGSTOREY',guid(st.sourceId)+',$,'+stepString(st.name)+',$,$,'+ref(placement)+',$,$,.ELEMENT.,'+elev);storeyRefs.set(st.sourceId,storey);storeyPlacementRefs.set(st.sourceId,placement);}
 emit('IFCRELAGGREGATES',guid(project.id+'-rel-storeys')+',$,'+stepString('Building storeys')+',$,'+ref(buildingRef)+',('+Array.from(storeyRefs.values()).map(ref).join(',')+')');
 const geom=new Map<string,{placement:number;shape:number}>();
 const rectangle=(w:number,h:number,center:boolean)=>{const p=emit('IFCCARTESIANPOINT',center?'('+(-w/2)+','+(-h/2)+')':'(0.,0.)'),d=emit('IFCDIRECTION','(1.,0.)'),a=emit('IFCAXIS2PLACEMENT2D',ref(p)+','+ref(d));return emit('IFCRECTANGLEPROFILEDEF','.AREA.,$,'+ref(a)+','+w+','+h);};
 const solid=(profile:number,axis:number,depth:number)=>{const d=emit('IFCDIRECTION','(0.,0.,1.)'),s=emit('IFCEXTRUDEDAREASOLID',ref(profile)+','+ref(axis)+','+ref(d)+','+depth),rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','SweptSolid',("+ref(s)+")"),shape=emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');return shape;};
 for(const w of project.walls){const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(w.levelId);if(len<1e-7||!parent)continue;const p=emit('IFCCARTESIANPOINT','('+w.start.x+','+w.start.y+',0.)'),normal=emit('IFCDIRECTION','('+dy/len+','+(-dx/len)+',0.)'),direction=emit('IFCDIRECTION','('+dx/len+','+dy/len+',0.)'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(normal)+','+ref(direction)),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis)),profile=rectangle(len,w.height,false),localAxis=emit('IFCAXIS2PLACEMENT3D',ref(origin)+','+ref(zDir)+','+ref(xDir)),shape=solid(profile,localAxis,w.thickness);geom.set(w.id,{placement,shape});}
 for(const c of project.columns??[]){const parent=storeyPlacementRefs.get(c.levelId);if(!parent||c.height<=0)continue;const p=emit('IFCCARTESIANPOINT','('+c.position.x+','+c.position.y+',0.)'),d=emit('IFCDIRECTION','('+Math.cos(c.rotation)+','+Math.sin(c.rotation)+',0.)'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(zDir)+','+ref(d)),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));let profile:number;if(c.shape==='circular'){const pp=emit('IFCCARTESIANPOINT','(0.,0.)'),pd=emit('IFCDIRECTION','(1.,0.)'),pa=emit('IFCAXIS2PLACEMENT2D',ref(pp)+','+ref(pd));profile=emit('IFCCIRCLEPROFILEDEF','.AREA.,$,'+ref(pa)+','+(c.width/2));}else profile=rectangle(c.width,c.depth,false);const localAxis=emit('IFCAXIS2PLACEMENT3D',ref(origin)+','+ref(zDir)+','+ref(xDir)),shape=solid(profile,localAxis,c.height);geom.set(c.id,{placement,shape});}
 for(const b of project.beams??[]){const dx=b.end.x-b.start.x,dy=b.end.y-b.start.y,len=Math.hypot(dx,dy),parent=storeyPlacementRefs.get(b.levelId);if(len<1e-7||!parent)continue;const p=emit('IFCCARTESIANPOINT','('+b.start.x+','+b.start.y+','+(b.elevationOffset)+')'),dir=emit('IFCDIRECTION','('+dx/len+','+dy/len+',0.)'),normal=emit('IFCDIRECTION','('+(-dy/len)+','+dx/len+',0.)'),axis=emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(dir)+','+ref(normal)),placement=emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis)),profile=rectangle(b.width,b.depth,true),localAxis=emit('IFCAXIS2PLACEMENT3D',ref(origin)+','+ref(zDir)+','+ref(xDir)),shape=solid(profile,localAxis,len);geom.set(b.id,{placement,shape});}
 // Additional model-derived solids and roof tessellation. Coordinates are metres in IFC project axes.
 const solidItem=(profile:number,axis:number,depth:number)=>{const d=emit('IFCDIRECTION','(0.,0.,1.)');return emit('IFCEXTRUDEDAREASOLID',ref(profile)+','+ref(axis)+','+ref(d)+','+depth);};
 const shapeFromItems=(items:number[],representationType='SweptSolid')=>{const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','"+representationType+"',("+items.map(ref).join(',')+")");return emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');};
 const axisAt=(x:number,y:number,z:number,refDirection=xDir,axisDirection=zDir)=>{const p=emit('IFCCARTESIANPOINT','('+x+','+y+','+z+')');return emit('IFCAXIS2PLACEMENT3D',ref(p)+','+ref(axisDirection)+','+ref(refDirection));};
 const placeAt=(parent:number,x:number,y:number,z:number,rotation=0)=>{const d=emit('IFCDIRECTION','('+Math.cos(rotation)+','+Math.sin(rotation)+',0.)'),axis=axisAt(x,y,z,d,zDir);return emit('IFCLOCALPLACEMENT',ref(parent)+','+ref(axis));};
 const polygonCurve=(points:{x:number;y:number}[],originPoint:{x:number;y:number})=>{
   const refs=points.map(p=>emit('IFCCARTESIANPOINT','('+(p.x-originPoint.x)+','+(p.y-originPoint.y)+')'));
   refs.push(refs[0]);
   return emit('IFCPOLYLINE','('+refs.map(ref).join(',')+')');
 };
 const polygonProfile=(outer:{x:number;y:number}[],holes:{x:number;y:number}[][]=[])=>{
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
 // Slabs are extruded from their polygon profile; void polygons remain explicit profile holes.
 for(const slab of project.slabs??[]){
   const parent=storeyPlacementRefs.get(slab.levelId);if(!parent||slab.polygon.length<3||slab.thickness<=0)continue;
   try{const placement=placeAt(parent,slab.polygon[0].x,slab.polygon[0].y,0),profile=polygonProfile(slab.polygon,slab.holes??[]),item=solidItem(profile,axisAt(0,0,-slab.thickness),slab.thickness),shape=shapeFromItems([item]);geom.set(slab.id,{placement,shape});}catch(error){warnings.push('Slab '+slab.id+' solid geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Space volumes use the room boundary and storey height as a preliminary volumetric envelope.
 for(const room of project.rooms){
   const parent=storeyPlacementRefs.get(room.levelId),level=project.levels.find(l=>l.id===room.levelId);if(!parent||room.polygon.length<3)continue;
   try{const placement=placeAt(parent,room.polygon[0].x,room.polygon[0].y,0),profile=polygonProfile(room.polygon),item=solidItem(profile,axisAt(0,0,0),level?.height??3),shape=shapeFromItems([item]);geom.set(room.id,{placement,shape});}catch(error){warnings.push('Space '+room.id+' volume geometry skipped: '+(error instanceof Error?error.message:'invalid profile'));}
 }
 // Furniture is exported as a bounding-envelope solid; detailed carcass parts are a separate fabrication schedule.
 for(const furniture of project.furniture){
   const parent=storeyPlacementRefs.get(furniture.levelId);if(!parent||furniture.width<=0||furniture.depth<=0||furniture.height<=0)continue;
   const placement=placeAt(parent,furniture.position.x,furniture.position.y,0,furniture.rotation),item=boxItem(0,0,0,furniture.width,furniture.depth,furniture.height),shape=shapeFromItems([item]);geom.set(furniture.id,{placement,shape});
 }
 // Straight stairs are decomposed into separate horizontal tread and vertical riser solids.
 for(const stair of project.stairs??[]){
   const parent=storeyPlacementRefs.get(stair.levelId);if(!parent||stair.run<=0||stair.rise<=0||stair.risers<1)continue;
   const placement=placeAt(parent,stair.position.x,stair.position.y,0,stair.rotation),items:number[]=[],tread=stair.run/stair.risers,riser=stair.rise/stair.risers,board=Math.min(.08,Math.max(.04,riser*.35));
   for(let i=0;i<stair.risers;i++){
     items.push(boxItem((i+.5)*tread,0,(i+1)*riser-board/2,tread,stair.width,board));
     if(i<stair.risers-1)items.push(boxItem((i+1)*tread-.025,0,i*riser+.025,.05,stair.width,Math.max(.02,riser-.05)));
   }
   geom.set(stair.id,{placement,shape:shapeFromItems(items)});
 }
 // Ramp uses a sloped local extrusion axis so its solid follows the run and rise.
 for(const ramp of project.ramps??[]){
   const parent=storeyPlacementRefs.get(ramp.levelId);if(!parent||ramp.run<=0||ramp.width<=0||ramp.thickness<=0)continue;
   const angle=Math.atan2(ramp.rise,ramp.run),rot=ramp.rotation,axisX=emit('IFCDIRECTION','('+(-Math.sin(rot))+','+Math.cos(rot)+',0.)'),axisZ=emit('IFCDIRECTION','('+(Math.cos(rot)*Math.cos(angle))+','+(Math.sin(rot)*Math.cos(angle))+','+Math.sin(angle)+')');
   const placement=placeAt(parent,ramp.position.x,ramp.position.y,0,rot),profile=rectangle(ramp.width,ramp.thickness,true),item=solidItem(profile,axisAt(0,0,0,axisX,axisZ),Math.hypot(ramp.run,ramp.rise)),shape=shapeFromItems([item]);geom.set(ramp.id,{placement,shape});
 }
 // Railing model is exported as posts plus top and intermediate rails within one product representation.
 for(const railing of project.railings??[]){
   const parent=storeyPlacementRefs.get(railing.levelId),dx=railing.end.x-railing.start.x,dy=railing.end.y-railing.start.y,len=Math.hypot(dx,dy);
   if(!parent||len<1e-6||railing.profileWidth<=0||railing.height<=0)continue;
   const placement=placeAt(parent,railing.start.x,railing.start.y,0,Math.atan2(dy,dx)),items:number[]=[],size=railing.profileWidth,posts=Math.max(2,Math.ceil(len/Math.max(size,railing.postSpacing))+1);
   for(let i=0;i<posts;i++)items.push(boxItem(len*i/(posts-1),0,railing.baseOffset,size,size,railing.height));
   for(const z of [railing.baseOffset+railing.height-size/2,railing.baseOffset+railing.height*.52])items.push(boxItem(len/2,0,z,len,size,size));
   geom.set(railing.id,{placement,shape:shapeFromItems(items)});
 }
 // Hosted opening voids and door/window fills receive solids in the wall-local coordinate system.
 for(const opening of project.openings){
   const wall=project.walls.find(item=>item.id===opening.wallId),wallGeom=wall?geom.get(wall.id):undefined;
   if(!wall||!wallGeom||opening.width<=0||opening.height<=0)continue;
   const start=axisAt(opening.offset,opening.sill,-wall.thickness/2),voidPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(start));
   const voidProfile=rectangle(opening.width,opening.height,false),voidItem=solidItem(voidProfile,axisAt(0,0,0),wall.thickness+.04),voidShape=shapeFromItems([voidItem]);geom.set(opening.id+'-void',{placement:voidPlacement,shape:voidShape});
   const fillPlacement=emit('IFCLOCALPLACEMENT',ref(wallGeom.placement)+','+ref(start)),fillProfile=rectangle(opening.width,opening.height,false),fillItem=solidItem(fillProfile,axisAt(0,0,0),.04),fillShape=shapeFromItems([fillItem]);geom.set(opening.id,{placement:fillPlacement,shape:fillShape});
 }
 // Gable and hip roofs use IFC4 tessellated face sets for their independently generated sloped facets.
 for(const roof of project.roofs??[]){
   const parent=storeyPlacementRefs.get(roof.levelId);if(!parent||(roof.form!=='gable'&&roof.form!=='hip'))continue;
   try{
     const generated=buildMultiPlaneRoof({id:roof.id,outline:roof.polygon,form:roof.form,ridgeAxis:roof.ridgeAxis??'x',eaveElevation:roof.elevationOffset,pitchDegrees:roof.pitchDegrees,thickness:roof.thickness,overhang:roof.overhang??0});
     const coordinates:number[][]=[],triangles:number[][]=[];
     for(const plane of generated.planes){const base=coordinates.length;for(const point of plane.points)coordinates.push([point.x,point.y,point.z]);for(let i=1;i<plane.points.length-1;i++)triangles.push([base+1,base+i+1,base+i+2]);}
     if(!triangles.length)continue;
     const pointList=emit('IFCCARTESIANPOINTLIST3D','('+coordinates.map(point=>'('+point.join(',')+')').join(',')+')');
     const faceSet=emit('IFCTRIANGULATEDFACESET',ref(pointList)+',$,.F.,('+triangles.map(face=>'('+face.join(',')+')').join(',')+'),
 for(const e of draft.elements){const g=geom.get(e.sourceId),args=guid(e.sourceId)+',$,'+stepString(e.name)+',$,$,'+(g?ref(g.placement):'$')+','+(g?ref(g.shape):'$')+',$',id=emit(e.entityType.toUpperCase(),args);elementRefs.set(e.globalId,id);}
 const grouped=new Map<string,number[]>();for(const e of draft.elements){const storey=storeyRefs.get(e.storeyId??''),item=elementRefs.get(e.globalId);if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);}
 for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid(project.id+'-contains-'+level)+',$,'+stepString('Storey elements')+',$,('+items.map(ref).join(',')+'),'+ref(storeyRefs.get(level)!));
 for(const rel of draft.relationships){const a=elementRefs.get(rel.relatingId),b=elementRefs.get(rel.relatedId);if(!a||!b)continue;if(rel.type==='IfcRelVoidsElement')emit('IFCRELVOIDSELEMENT',guid(project.id+'-void-'+rel.relatedId)+',$,'+stepString('Hosted opening')+',$,'+ref(a)+','+ref(b));else if(rel.type==='IfcRelFillsElement')emit('IFCRELFILLSELEMENT',guid(project.id+'-fill-'+rel.relatedId)+',$,'+stepString('Opening fill')+',$,'+ref(a)+','+ref(b));}
 for(const e of draft.elements)for(const set of e.propertySets){const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',stepString(p.name)+',$,'+valueStep(p.value)+',$')),pset=emit('IFCPROPERTYSET',guid(e.sourceId+'-'+set.name)+',$,'+stepString(set.name)+',$,('+props.map(ref).join(',')+')'),obj=elementRefs.get(e.globalId);if(obj)emit('IFCRELDEFINESBYPROPERTIES',guid(e.sourceId+'-pset-'+set.name)+',$,'+stepString('Element properties')+',$,('+ref(obj)+'),'+ref(pset));}
 const header=['ISO-10303-21;','HEADER;',"FILE_DESCRIPTION(('Architect AI BIM Studio IFC4 exchange; wall/column/beam swept solids; remaining elements semantic only'),'2;1');","FILE_NAME("+stepString(project.name+'.ifc')+",'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');","FILE_SCHEMA(('IFC4'));",'ENDSEC;','DATA;'];
 return header.concat(lines,'ENDSEC;','END-ISO-10303-21;').join('\n');
}
);
     const rep=emit('IFCSHAPEREPRESENTATION',ref(bodyContext)+",'Body','Tessellation',("+ref(faceSet)+")"),shape=emit('IFCPRODUCTDEFINITIONSHAPE','$,$,('+ref(rep)+')');
     geom.set(roof.id,{placement:placeAt(parent,0,0,0),shape});
   }catch(error){warnings.push('Roof '+roof.id+' tessellated geometry skipped: '+(error instanceof Error?error.message:'unsupported footprint'));}
 }
 const elementRefs=new Map<string,number>();
 for(const e of draft.elements){const g=geom.get(e.sourceId),args=guid(e.sourceId)+',$,'+stepString(e.name)+',$,$,'+(g?ref(g.placement):'$')+','+(g?ref(g.shape):'$')+',$',id=emit(e.entityType.toUpperCase(),args);elementRefs.set(e.globalId,id);}
 const grouped=new Map<string,number[]>();for(const e of draft.elements){const storey=storeyRefs.get(e.storeyId??''),item=elementRefs.get(e.globalId);if(storey&&item)grouped.set(e.storeyId!,[...(grouped.get(e.storeyId!)??[]),item]);}
 for(const [level,items] of grouped)emit('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid(project.id+'-contains-'+level)+',$,'+stepString('Storey elements')+',$,('+items.map(ref).join(',')+'),'+ref(storeyRefs.get(level)!));
 for(const rel of draft.relationships){const a=elementRefs.get(rel.relatingId),b=elementRefs.get(rel.relatedId);if(!a||!b)continue;if(rel.type==='IfcRelVoidsElement')emit('IFCRELVOIDSELEMENT',guid(project.id+'-void-'+rel.relatedId)+',$,'+stepString('Hosted opening')+',$,'+ref(a)+','+ref(b));else if(rel.type==='IfcRelFillsElement')emit('IFCRELFILLSELEMENT',guid(project.id+'-fill-'+rel.relatedId)+',$,'+stepString('Opening fill')+',$,'+ref(a)+','+ref(b));}
 for(const e of draft.elements)for(const set of e.propertySets){const props=set.properties.map(p=>emit('IFCPROPERTYSINGLEVALUE',stepString(p.name)+',$,'+valueStep(p.value)+',$')),pset=emit('IFCPROPERTYSET',guid(e.sourceId+'-'+set.name)+',$,'+stepString(set.name)+',$,('+props.map(ref).join(',')+')'),obj=elementRefs.get(e.globalId);if(obj)emit('IFCRELDEFINESBYPROPERTIES',guid(e.sourceId+'-pset-'+set.name)+',$,'+stepString('Element properties')+',$,('+ref(obj)+'),'+ref(pset));}
 const header=['ISO-10303-21;','HEADER;',"FILE_DESCRIPTION(('Architect AI BIM Studio IFC4 exchange; wall/column/beam swept solids; remaining elements semantic only'),'2;1');","FILE_NAME("+stepString(project.name+'.ifc')+",'2026-12-02T00:00:00',('Architect AI BIM Studio'),('OpenAI'),'Architect AI BIM Studio','Architect AI BIM Studio','');","FILE_SCHEMA(('IFC4'));",'ENDSEC;','DATA;'];
 return header.concat(lines,'ENDSEC;','END-ISO-10303-21;').join('\n');
}
