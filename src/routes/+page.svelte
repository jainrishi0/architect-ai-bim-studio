<script lang="ts">
  import { onMount } from 'svelte';
  import { createEmptyProject, type Project, type Point2D, type Wall, type Opening, type Room, type Furniture, type FurnitureKind, type MaterialFinish, type WallAssembly, type ConstructionLayer, type FloorSlab, type Column, type Beam, type Stair, type Ramp, type Railing, type Roof, type MEPDevice, type MEPRun } from '$lib/model/types';
  import { detectRooms } from '$lib/geometry/rooms';
  import { createFurniture, furnitureFootprint, FURNITURE_CATALOG } from '$lib/geometry/furniture';
  import { buildWallFinishTakeoff } from '$lib/geometry/finishes';
  import { buildRoomFinishTakeoff } from '$lib/geometry/room-finishes';
  import { distance, snapPoint } from '$lib/geometry/measure';
  import { dimensionLinePoints, measuredDimension } from '$lib/documentation/dimensions';
  import { validateProject } from '$lib/model/validate';
  import { checkFurnitureOverlaps, checkFurnitureClearances } from '$lib/geometry/coordination';
  import { detectWallJunctions } from '$lib/geometry/wall-coordination';
  import { migrateProjectData } from '$lib/model/migrations';
  import { gridLabelPosition } from '$lib/geometry/grids';
  import { snapToWallGeometry } from '$lib/geometry/snapping';
  import { formatLength } from '$lib/geometry/length-format';
  import { buildAssemblyTakeoff } from '$lib/geometry/assembly-takeoff';
  import { buildWallSchedule } from '$lib/geometry/wall-schedule';
  import { buildRoomSchedule } from '$lib/geometry/room-schedule';
  import { slabNetArea, slabVolume } from '$lib/geometry/slabs';
  import { generatePlanSvg } from '$lib/documentation/plan-svg';
  import { generatePlanDxf } from '$lib/documentation/plan-dxf';
  import { generateWallElevationSvg } from '$lib/documentation/wall-elevation-svg';
  import { generatePlanSheetSvg } from '$lib/documentation/plan-sheet-svg';
  import { generateSectionSvg } from '$lib/documentation/section-svg';
  import { generateConstructionSet } from '$lib/documentation/construction-set';
  import { exportIfc4Step } from '$lib/exchange/ifc-step';
  import { applyModelTransaction, type ModelCommand } from '$lib/model/transactions';
  import { openingScheduleCsv } from '$lib/geometry/opening-schedule';
  import { columnFootprint } from '$lib/geometry/columns';
  import { beamFootprint } from '$lib/geometry/beams';
  import { stairFootprint } from '$lib/geometry/stairs';
  import { rampFootprint } from '$lib/geometry/ramps';
  import { railingFootprint } from '$lib/geometry/railings';
  import { mepScheduleCsv, checkMEPCoordination, mepRunFootprint, mepDeviceFootprint } from '$lib/geometry/mep';
  import { beamScheduleCsv } from '$lib/geometry/beam-schedule';
  import { stairScheduleCsv } from '$lib/geometry/stair-schedule';
  import { rampScheduleCsv } from '$lib/geometry/ramp-schedule';
  import { railingScheduleCsv } from '$lib/geometry/railing-schedule';
  import { roofScheduleCsv } from '$lib/geometry/roof-schedule';
  import { columnScheduleCsv } from '$lib/geometry/column-schedule';
  import { buildCabinetAssembly, cabinetSpecFromFurniture } from '$lib/geometry/cabinetry';
  import { generateCeilingLightLayout, ceilingLayoutToMepDevices } from '$lib/geometry/lighting';
  import { evaluateProjectAccessibility, checkTurningSpace, planAccessibleRoute, type AccessibilityRuleSet } from '$lib/geometry/accessibility';
  import { routeCirculation, type CirculationRouteResult } from '$lib/geometry/circulation';
  import { routeBuildingCirculation } from '$lib/geometry/building-circulation';
  import { appendAuditEntry, auditHistoryCsv, parseAuditHistory, type AuditSource } from '$lib/model/audit-log';
  import { parseProjectJson, serializeProjectJson } from '$lib/model/project-io';
  import ModelViewport from '$lib/viewport/ModelViewport.svelte';
  let viewMode: '2d' | '3d' = '2d';

  type Tool = 'select' | 'wall' | 'opening' | 'room' | 'furniture' | 'dimension' | 'grid' | 'column' | 'beam' | 'stair' | 'ramp' | 'railing' | 'roof' | 'mep-device' | 'mep-run';
  let project = createEmptyProject('Untitled interior');
  let tool: Tool = 'wall';
  let activeLevelId = project.levels[0].id;
  let levelDraftName = 'First Floor';
  let sheetDraftName = 'Ground floor plan';
  let walls: Wall[] = [];
  let openings: Opening[] = [];
  let rooms: Room[] = [];
  let slabs: FloorSlab[] = project.slabs ?? [];
  let columns: Column[] = project.columns ?? [];
  let beams: Beam[] = project.beams ?? [];
  let stairs: Stair[] = project.stairs ?? [];
  let ramps: Ramp[] = project.ramps ?? [];
  let railings: Railing[] = project.railings ?? [];
  let roofs: Roof[] = project.roofs ?? [];
  let mepDevices: MEPDevice[] = project.mepDevices ?? [];
  let mepRuns: MEPRun[] = project.mepRuns ?? [];
  let mepSystem: MEPDevice['system'] = 'hvac';
  let mepDeviceKind: MEPDevice['kind'] = 'diffuser';
  let mepRunKind: MEPRun['kind'] = 'duct';
  let roofForm: 'single-plane' | 'gable' | 'hip' = 'single-plane';
  let furniture: Furniture[] = [];
  let finishes: MaterialFinish[] = [];
  let dimensions = project.dimensions ?? [];
  let grids = project.grids ?? [];
  let wallAssemblies: WallAssembly[] = project.wallAssemblies ?? [];
  let assemblyNameDraft = '';
  let layerNameDraft = 'Board finish';
  let layerMaterialDraft = 'Material';
  let layerThicknessDraft = 0.012;
  let layerFunctionDraft: ConstructionLayer['function'] = 'finish';
  let furnitureKind: FurnitureKind = 'sofa';
  let rcpTargetLux = 300;
  let rcpFixtureLumens = 1600;
  let accessibilityRules: AccessibilityRuleSet = { minimumDoorClearWidth: 0.9, minimumRouteClearWidth: 1.2, minimumTreadDepth: 0.28, maximumRiserHeight: 0.18, maximumRampSlope: 1/12, maximumRampRiseBetweenLandings: 0.75, turningCircleDiameter: 1.5 };
  let turningSpaceResult: string | null = null;
  let circulationStartX = 0.5;
  let circulationStartY = 0.5;
  let circulationEndX = 3.5;
  let circulationEndY = 0.5;
  let circulationRoute: CirculationRouteResult | null = null;
  let circulationRouteRoomId: string | null = null;
  let circulationDestinationRoomId = '';
  let aiProvider: 'openai' | 'anthropic' = 'openai';
  let aiBusy = false;
  let auditLog = [] as ReturnType<typeof parseAuditHistory>;
  let openingKind: 'door' | 'window' = 'door';
  let selectedId: string | null = null;
  let firstPoint: Point2D | null = null;
  let cursor: Point2D | null = null;
  let snap = true;
  let grid = true;
  let zoom = 100;
  type Snapshot = { walls: Wall[]; openings: Opening[]; rooms: Room[]; furniture: Furniture[]; finishes: MaterialFinish[]; slabs: FloorSlab[]; dimensions: typeof dimensions; wallAssemblies: WallAssembly[]; grids: typeof grids; levels: Project['levels']; sheets: NonNullable<Project['sheets']>; columns: Column[]; beams: Beam[]; stairs: Stair[]; ramps: Ramp[]; railings: Railing[]; roofs: Roof[]; mepDevices: MEPDevice[]; mepRuns: MEPRun[] };
  let undoStack: Snapshot[] = [];
  let hydrated = false;

  onMount(() => {
    try {
      const saved = localStorage.getItem('architect-ai-bim-project-v1');
      if (saved) {
        const data = migrateProjectData(JSON.parse(saved));
        if (data) {
          project = data; dimensions = data.dimensions ?? []; grids = data.grids ?? []; wallAssemblies = data.wallAssemblies ?? []; activeLevelId = data.levels[0]?.id ?? activeLevelId; slabs = data.slabs ?? []; columns=data.columns??[]; beams=data.beams??[]; stairs=data.stairs??[]; ramps=data.ramps??[]; railings=data.railings??[]; roofs=data.roofs??[]; mepDevices=data.mepDevices??[]; mepRuns=data.mepRuns??[]; walls = data.walls; openings = Array.isArray(data.openings) ? data.openings : []; rooms = Array.isArray(data.rooms) ? data.rooms : []; furniture = Array.isArray(data.furniture) ? data.furniture : []; finishes = Array.isArray(data.finishes) ? data.finishes : []; project.rooms = rooms; project.furniture = furniture; project.finishes = finishes; status = 'Project restored · schema-v1 fields normalized';
        } else { status = 'Saved project format is unsupported or malformed'; }
      }
    } catch { status = 'Autosave could not be read; starting a fresh project'; }
    try { auditLog = parseAuditHistory(JSON.parse(localStorage.getItem('architect-ai-bim-audit-v1') ?? '[]')); } catch { auditLog = []; }
    hydrated = true;
  });

  $: if (hydrated) {
    try { localStorage.setItem('architect-ai-bim-project-v1', JSON.stringify({ ...project, walls, openings, rooms, furniture, finishes, dimensions, updatedAt: new Date().toISOString() })); }
    catch { /* Storage may be disabled or full; manual export remains available. */ }
  }
  $: if (hydrated) { try { localStorage.setItem('architect-ai-bim-audit-v1', JSON.stringify(auditLog)); } catch { /* A full or disabled store does not block model editing. */ } }
  let status = 'Click once to start a wall, then click to finish';
  let canvas: SVGSVGElement;
  let importFileInput: HTMLInputElement;

  const worldToSvg = (p: Point2D) => ({ x: 600 + p.x * zoom, y: 360 - p.y * zoom });
  function eventPoint(event: MouseEvent): Point2D {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * 1200 / rect.width, y: (event.clientY - rect.top) * 720 / rect.height };
  }
  function svgToWorld(p: Point2D): Point2D {
    const raw = { x: (p.x - 600) / zoom, y: (360 - p.y) / zoom };
    if (!snap) return raw;
    const modelSnap = snapToWallGeometry(raw, walls.filter(w => w.levelId === activeLevelId), 0.12);
    return modelSnap ?? snapPoint(raw, 0.25);
  }
  function saveUndo() {
    undoStack=[...undoStack,{walls:structuredClone(walls),openings:structuredClone(openings),rooms:structuredClone(rooms),furniture:structuredClone(furniture),finishes:structuredClone(finishes),slabs:structuredClone(slabs),dimensions:structuredClone(dimensions),wallAssemblies:structuredClone(wallAssemblies),grids:structuredClone(grids),levels:structuredClone(project.levels),sheets:structuredClone(project.sheets??[]),columns:structuredClone(columns),beams:structuredClone(beams),stairs:structuredClone(stairs),ramps:structuredClone(ramps),railings:structuredClone(railings),roofs:structuredClone(roofs),mepDevices:structuredClone(mepDevices),mepRuns:structuredClone(mepRuns)}];
    if(undoStack.length>80) undoStack=undoStack.slice(-80);
  }
  function pointInPolygon(point:Point2D, polygon:Point2D[]):boolean {
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  function updateSelectedFurniture(field:'width'|'depth'|'height'|'seatHeight'|'backHeight'|'armHeight'|'topThickness'|'legHeight'|'panelThickness'|'doorCount'|'drawerCount'|'shelfCount',value:number){
    if(!selectedId||!furniture.some(f=>f.id===selectedId)||!Number.isFinite(value))return;
    saveUndo();
    furniture=furniture.map(f=>f.id===selectedId?({...f,...(['width','depth','height'].includes(field)?{[field]:Math.max(.02,value)}:{parameters:{...(f.parameters??{}),[field]:Math.max(0,value)}})}):f);
    project.furniture=furniture;status='Parametric dimensions/construction updated';
  }
  function rotateSelectedFurniture(delta:number){
    if(!selectedId)return;
    const item=furniture.find(f=>f.id===selectedId);if(!item)return;
    saveUndo();furniture=furniture.map(f=>f.id===selectedId?{...f,rotation:f.rotation+delta}:f);project.furniture=furniture;
    status='Furniture rotated · '+Math.round((furniture.find(f=>f.id===selectedId)!.rotation*180/Math.PI)%360)+'°';
  }
  let finishDraftName='';
  let finishDraftColor='#d8d0c2';
  let finishDraftCategory:MaterialFinish['category']='wall';
  let finishDraftUnit:MaterialFinish['unit']='m²';
  let finishDraftWaste=8;
  let finishDraftCoverage=1;
  let finishDraftCost=0;
  function addFinishFromLibrary(){
    const name=finishDraftName.trim();if(!name){status='Enter a finish/material name first';return;}
    saveUndo();const finish:MaterialFinish={id:crypto.randomUUID(),name,category:finishDraftCategory,colorHex:finishDraftColor,unit:finishDraftUnit,wastePercent:Math.max(0,finishDraftWaste),coveragePerUnit:Math.max(.001,finishDraftCoverage),unitCost:Math.max(0,finishDraftCost),currency:'INR',finish:'Specify finish',notes:'Created in project material library'};
    finishes=[...finishes,finish];project.finishes=finishes;finishDraftName='';status='Material added to project library';
  }
  function deleteFinish(id:string){
    if(walls.some(w=>w.finishId===id)){status='Finish is assigned to a wall. Clear assignments before deleting.';return;}
    saveUndo();finishes=finishes.filter(f=>f.id!==id);project.finishes=finishes;status='Material removed from library';
  }
  function exportFinishSchedule(){
    const rows=[['Finish','Category','Manufacturer','Product code','Net area m2','Order quantity','Unit','Waste %','Unit cost INR','Estimated cost INR'],...finishTakeoff.map(r=>[r.finish.name,r.finish.category,r.finish.manufacturer??'',r.finish.productCode??'',r.netArea.toFixed(2),r.orderQuantity.toFixed(2),r.unit,String(r.finish.wastePercent??0),String(r.finish.unitCost??''),r.estimatedCost==null?'':r.estimatedCost.toFixed(2)])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-finish-schedule.csv';a.click();URL.revokeObjectURL(url);status='Finish schedule CSV exported';
  }
  function createDefaultWallFinish() {
    saveUndo();const finish: MaterialFinish = { id: crypto.randomUUID(), name: 'Warm mineral paint', category: 'wall', colorHex: '#e5dfd2', finish: 'Matte', unit: 'm²', wastePercent: 8, notes: 'Editable starter finish' };
    finishes = [...finishes, finish]; project.finishes = finishes; status = 'Starter finish added to project library';
  }
  function createPlanSheet() {
    const sheet={id:crypto.randomUUID(),name:sheetDraftName.trim()||'Floor plan',number:'A-'+String(101+(project.sheets?.length??0)).padStart(3,'0'),paper:'A3' as const,scale:'1:100',viewIds:[]};
    saveUndo();project.sheets=[...(project.sheets??[]),sheet];sheetDraftName='';status='A3 plan sheet created · vector layout ready';
  }
  function exportPlanSheet(sheetId:string) {
    const sheet=project.sheets?.find(item=>item.id===sheetId);if(!sheet)return;
    const svg=generatePlanSheetSvg(activeLevelProject(),sheet);
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-'+sheet.number+'.svg';a.click();URL.revokeObjectURL(url);status='Printable drawing sheet exported';
  }
  function createSlabFromRoom(roomId:string) {
    const room=rooms.find(item=>item.id===roomId);if(!room)return;
    if(slabs.some(slab=>slab.name===room.name+' slab'&&slab.levelId===room.levelId)){status='A slab already exists for this room name and level';return;}
    saveUndo();const slab:FloorSlab={id:crypto.randomUUID(),name:room.name+' slab',polygon:structuredClone(room.polygon),thickness:.15,levelId:room.levelId,finishId:room.floorFinishId};
    slabs=[...slabs,slab];project.slabs=slabs;status='Floor slab created from room boundary · 150 mm';
  }
  function updateGridName(gridId:string,name:string) {
    if(!name.trim()){status='Grid name cannot be empty';return;}
    saveUndo();grids=grids.map(axis=>axis.id===gridId?{...axis,name,bubble:name}:axis);project.grids=grids;status='Grid axis label updated';
  }
  function addBuildingLevel() {
    const name=levelDraftName.trim();if(!name){status='Enter a storey name';return;}
    saveUndo();const elevation=project.levels.reduce((max,l)=>Math.max(max,l.elevation),0)+3;
    const level={id:crypto.randomUUID(),name,elevation,height:3};
    project={...project,levels:[...project.levels,level]};activeLevelId=level.id;levelDraftName='';status='Storey created at '+elevation.toFixed(2)+' m elevation';
  }
  function addWallAssembly() {
    const name=assemblyNameDraft.trim(); if(!name){status='Give the assembly a descriptive name';return;}
    saveUndo(); const assembly:WallAssembly={id:crypto.randomUUID(),name,category:'wall',description:'Project-defined layered wall build-up',layers:[{id:crypto.randomUUID(),name:'Base layer',material:'Specify material',thickness:0.12,function:'structure'}]};
    wallAssemblies=[...wallAssemblies,assembly];project.wallAssemblies=wallAssemblies;assemblyNameDraft='';status='Wall assembly created with editable layer';
  }
  function addAssemblyLayer(assemblyId:string) {
    if(!layerNameDraft.trim()||!layerMaterialDraft.trim()||!Number.isFinite(layerThicknessDraft)||layerThicknessDraft<=0){status='Layer name, material and positive thickness are required';return;}
    saveUndo();wallAssemblies=wallAssemblies.map(a=>a.id===assemblyId?{...a,layers:[...a.layers,{id:crypto.randomUUID(),name:layerNameDraft.trim(),material:layerMaterialDraft.trim(),thickness:layerThicknessDraft,function:layerFunctionDraft}]}:a);project.wallAssemblies=wallAssemblies;status='Construction layer added';
  }
  function updateAssemblyLayer(assemblyId:string,layerId:string,field:'name'|'material'|'thickness',value:string|number) {
    const next=wallAssemblies.map(a=>a.id===assemblyId?{...a,layers:a.layers.map(l=>l.id===layerId?{...l,[field]:field==='thickness'?Math.max(.001,Number(value)||.001):String(value)}:l)}:a);
    const assembly=next.find(a=>a.id===assemblyId);if(!assembly)return;
    if(field!=='thickness'&&!String(value).trim()){status='Layer label cannot be empty';return;}
    saveUndo();wallAssemblies=next;project.wallAssemblies=next;
    const total=assembly.layers.reduce((sum,l)=>sum+(Number.isFinite(l.thickness)&&l.thickness>0?l.thickness:0),0);
    walls=walls.map(w=>w.assemblyId===assemblyId?{...w,thickness:total}:w);project.walls=walls;status='Layer edited · assigned wall thickness synchronized';
  }
  function moveAssemblyLayer(assemblyId:string,layerId:string,delta:-1|1) {
    const assembly=wallAssemblies.find(a=>a.id===assemblyId);if(!assembly)return;
    const index=assembly.layers.findIndex(l=>l.id===layerId),target=index+delta;if(index<0||target<0||target>=assembly.layers.length)return;
    saveUndo();const layers=[...assembly.layers];[layers[index],layers[target]]=[layers[target],layers[index]];
    wallAssemblies=wallAssemblies.map(a=>a.id===assemblyId?{...a,layers}:a);project.wallAssemblies=wallAssemblies;status='Assembly layer order updated · exterior to interior';
  }
  function removeAssemblyLayer(assemblyId:string,layerId:string) {
    saveUndo();wallAssemblies=wallAssemblies.map(a=>a.id===assemblyId?{...a,layers:a.layers.filter(l=>l.id!==layerId)}:a);project.wallAssemblies=wallAssemblies;status='Construction layer removed';
  }
  function assignWallAssembly(assemblyId:string) {
    if(!selectedId||!walls.some(w=>w.id===selectedId))return;
    const assembly=wallAssemblies.find(a=>a.id===assemblyId);saveUndo();walls=walls.map(w=>w.id===selectedId?{...w,assemblyId:assembly?.id,thickness:assembly?assembly.layers.reduce((sum,l)=>sum+Math.max(0,l.thickness),0):w.thickness}:w);project.walls=walls;status=assembly?'Assembly assigned · wall thickness reconciled to layer sum':'Wall assembly unassigned';
  }
  function assignWallFinish(finishId: string) {
    if (!selectedId || !walls.some(w => w.id === selectedId)) return;
    saveUndo(); walls = walls.map(w => w.id === selectedId ? { ...w, finishId: finishId || undefined } : w); status = finishId ? 'Wall finish assigned' : 'Wall finish cleared';
  }
  $: finishTakeoff = buildWallFinishTakeoff(walls, openings, finishes);
  $: floorTakeoff = buildRoomFinishTakeoff(rooms, finishes, 'floor');
  $: ceilingTakeoff = buildRoomFinishTakeoff(rooms, finishes, 'ceiling');
  function assignRoomFinish(roomId: string, surface: 'floor'|'ceiling', finishId: string) { saveUndo(); rooms = rooms.map(room => room.id === roomId ? { ...room, [surface === 'floor' ? 'floorFinishId' : 'ceilingFinishId']: finishId || undefined } : room); project.rooms = rooms; status = surface === 'floor' ? 'Room floor finish assigned' : 'Room ceiling finish assigned'; }
  function exportRoomFinishSchedule() {
    const rows: string[][] = [['Surface','Finish','Room count','Net area m2','Order quantity','Unit','Waste %','Unit cost INR','Estimated cost INR']];
    for (const [surface, takeoff] of [['Floor', floorTakeoff], ['Ceiling', ceilingTakeoff]] as const) for (const row of takeoff) rows.push([surface,row.finish.name,String(row.elementCount),row.netArea.toFixed(2),row.orderQuantity.toFixed(2),row.unit,String(row.finish.wastePercent??0),String(row.finish.unitCost??''),row.estimatedCost==null?'':row.estimatedCost.toFixed(2)]);
    const csv=rows.map(row=>row.map(value=>'\"'+value.replaceAll('\"','\"\"')+'\"').join(',')).join('\\n'); const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='architect-ai-room-finish-schedule.csv'; a.click(); URL.revokeObjectURL(url); status='Room finish schedule exported';
  }
  $: assemblyTakeoff = buildAssemblyTakeoff({ ...project, walls, openings, wallAssemblies, finishes });
  $: wallSchedule = buildWallSchedule({ ...project, walls, openings, wallAssemblies, finishes });
  $: roomSchedule = buildRoomSchedule({ ...project, rooms, finishes });
  $: slabSchedule = slabs.map(slab=>({slab,area:slabNetArea(slab),volume:slabVolume(slab)}));
  $: wallJunctions = detectWallJunctions(walls);
  $: mepIssues = checkMEPCoordination(mepDevices,mepRuns);
  $: accessibilityIssues = evaluateProjectAccessibility({ ...project, walls, openings, rooms, furniture, finishes, stairs, ramps }, accessibilityRules);
  $: modelIssues = [...validateProject({ ...project, walls, openings, rooms, furniture, finishes }), ...accessibilityIssues, ...mepIssues.map(issue=>({code:issue.code,severity:'warning' as const,elementId:issue.elementId,message:issue.message+' Related: '+issue.relatedId})), ...checkFurnitureOverlaps(furniture), ...checkFurnitureClearances(furniture,0.9), ...wallJunctions.filter(j=>j.kind==='near-miss').map(j=>({code:'WALL_NEAR_MISS',severity:'warning' as const,elementId:j.wallA,message:'Wall '+j.wallA+' is '+(j.distance*1000).toFixed(0)+' mm from wall '+j.wallB+'; align or intentionally separate the junction.'}))];
  $: modelErrorCount = modelIssues.filter(issue => issue.severity === 'error').length;
  $: modelWarningCount = modelIssues.filter(issue => issue.severity === 'warning').length;
  function exportSlabSchedule() {
    const rows=[['Slab','Level','Area m2','Thickness m','Volume m3','Finish'],...slabSchedule.map(r=>[r.slab.name,project.levels.find(l=>l.id===r.slab.levelId)?.name??'',r.area.toFixed(2),r.slab.thickness.toFixed(3),r.volume.toFixed(3),finishes.find(f=>f.id===r.slab.finishId)?.name??'Unassigned'])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-slab-schedule.csv';a.click();URL.revokeObjectURL(url);status='Slab quantity schedule exported';
  }
  function exportRoomSchedule() {
    const rows=[['Room','Level','Area m2','Perimeter m','Floor finish','Ceiling finish'],...roomSchedule.map(r=>[r.name,r.level,r.area.toFixed(2),r.perimeter.toFixed(2),r.floorFinish,r.ceilingFinish])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-room-schedule.csv';a.click();URL.revokeObjectURL(url);status='Room schedule exported';
  }
  function exportMepSchedule(){const csv=mepScheduleCsv(mepDevices,mepRuns);const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-mep-schedule.csv';a.click();URL.revokeObjectURL(url);status='MEP equipment and service-run schedule exported';}
  function exportRoofSchedule(){const csv=roofScheduleCsv({...project,roofs});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-roof-schedule.csv';a.click();URL.revokeObjectURL(url);status='Roof pitch and material schedule exported';}
  function exportRailingSchedule(){const csv=railingScheduleCsv({...project,railings});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-railing-schedule.csv';a.click();URL.revokeObjectURL(url);status='Railing run and post schedule exported';}
  function exportRampSchedule(){const csv=rampScheduleCsv({...project,ramps});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-ramp-schedule.csv';a.click();URL.revokeObjectURL(url);status='Ramp schedule exported · slope target flagged';}
  function exportStairSchedule(){const csv=stairScheduleCsv({...project,stairs});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-stair-schedule.csv';a.click();URL.revokeObjectURL(url);status='Stair schedule exported · riser/tread data included';}
  function exportBeamSchedule(){const csv=beamScheduleCsv({...project,beams});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-beam-schedule.csv';a.click();URL.revokeObjectURL(url);status='Structural beam schedule exported';}
  function exportColumnSchedule(){
    const csv=columnScheduleCsv({...project,columns});const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-column-schedule.csv';a.click();URL.revokeObjectURL(url);status='Structural column schedule exported';
  }
  function exportOpeningSchedule() {
    const csv=openingScheduleCsv({...project,walls,openings});
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-door-window-schedule.csv';a.click();URL.revokeObjectURL(url);status='Door/window schedule exported · host and storey linked';
  }
  function exportWallSchedule() {
    const rows=[['Wall ID','Level','Length m','Height m','Thickness m','Gross area m2','Opening area m2','Net area m2','Assembly','Finish'],...wallSchedule.map(r=>[r.wallId,r.level,r.length.toFixed(3),r.height.toFixed(3),r.thickness.toFixed(3),r.grossArea.toFixed(2),r.openingArea.toFixed(2),r.netArea.toFixed(2),r.assembly,r.finish])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-wall-schedule.csv';a.click();URL.revokeObjectURL(url);status='Wall schedule exported';
  }
  function exportAssemblyTakeoff() {
    const rows=[['Assembly','Layer','Material','Thickness m','Net area m2','Order area m2','Volume m3','Waste %'],...assemblyTakeoff.map(r=>[r.assemblyName,r.layerName,r.material,r.thickness.toFixed(3),r.netArea.toFixed(2),r.orderArea.toFixed(2),r.volume.toFixed(3),String(r.wastePercent)])];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-assembly-takeoff.csv';a.click();URL.revokeObjectURL(url);status='Layered assembly takeoff exported';
  }
  function inspectIssue(elementId?: string) { if (!elementId) return; selectedId = elementId; tool = 'select'; status = 'Issue element selected · inspect properties and correct the model'; }
  function downloadCsv(filename: string, rows: (string|number)[][]) {
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
  }
  function exportCabinetCutList(item: Furniture) {
    try {
      const assembly=buildCabinetAssembly(cabinetSpecFromFurniture(item));
      const rows:(string|number)[][]=[['Record','Part / Hardware','Category / Kind','Material role','X m','Y m','Z m','Width m','Depth m','Height m','Face area m2','Quantity','Notes']];
      for(const part of assembly.parts)rows.push(['PART',part.name,part.category,part.materialRole,part.x.toFixed(3),part.y.toFixed(3),part.z.toFixed(3),part.width.toFixed(3),part.depth.toFixed(3),part.height.toFixed(3),part.faceArea.toFixed(3),'','']);
      for(const hardware of assembly.hardware)rows.push(['HARDWARE',hardware.kind,'','', '', '', '', '', '', '', '',hardware.quantity,hardware.note]);
      rows.push(['SUMMARY','Carcass/interior surface','','','','','','','','',assembly.carcassFaceArea.toFixed(3),'','']);
      rows.push(['SUMMARY','Front face area','','','','','','','','',assembly.frontFaceArea.toFixed(3),'','']);
      rows.push(['SUMMARY','Panel volume','','','','','','','','',assembly.totalPanelVolume.toFixed(4),'','']);
      downloadCsv('architect-ai-cabinet-'+item.id.slice(0,8)+'-cut-list.csv',rows);
      status='Cabinet cut list exported · '+assembly.parts.length+' panels · '+assembly.hardware.reduce((sum,item)=>sum+item.quantity,0)+' hardware units';
    } catch(error) { status='Cabinet schedule unavailable · '+(error instanceof Error?error.message:'invalid cabinet parameters'); }
  }
  function exportRoomCeilingLayout(room: Room) {
    try {
      const level=project.levels.find(item=>item.id===room.levelId);
      const result=generateCeilingLightLayout({roomId:room.id,roomPolygon:room.polygon,targetLux:rcpTargetLux,fixtureLumens:rcpFixtureLumens,
        utilizationFactor:.6,maintenanceFactor:.8,fixtureWidth:.15,fixtureDepth:.15,ceilingElevation:(level?.elevation??0)+(level?.height??3),wallOffset:.25,
        obstacles:furniture.filter(item=>item.levelId===room.levelId).map(item=>({id:item.id,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}))});
      const rows:(string|number)[][]=[['Record','Room','Target lux','Fixture lumens','Required fixtures','Placed fixtures','Unplaced','Utilization factor','Maintenance factor'],
        ['DESIGN BASIS',room.name,rcpTargetLux,rcpFixtureLumens,result.calculation.requiredFixtures,result.fixtures.length,result.unplacedFixtures,.6,.8],
        ['FIXTURE','Fixture ID','X m','Y m','Width m','Depth m','Elevation m']];
      for(const fixture of result.fixtures)rows.push(['LIGHT',fixture.id,fixture.position.x.toFixed(3),fixture.position.y.toFixed(3),fixture.width,fixture.depth,fixture.elevation]);
      downloadCsv('architect-ai-'+room.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-reflected-ceiling.csv',rows);
      status=result.unplacedFixtures?'RCP layout exported · '+result.unplacedFixtures+' fixture(s) could not be placed':'Preliminary reflected-ceiling layout exported · '+result.fixtures.length+' fixtures';
    } catch(error) { status='RCP layout unavailable · '+(error instanceof Error?error.message:'invalid room/lighting inputs'); }
  }
  function applyRoomCeilingLayout(room: Room) {
    try {
      const level=project.levels.find(item=>item.id===room.levelId);
      const layout=generateCeilingLightLayout({roomId:room.id,roomPolygon:room.polygon,targetLux:rcpTargetLux,fixtureLumens:rcpFixtureLumens,
        utilizationFactor:.6,maintenanceFactor:.8,fixtureWidth:.15,fixtureDepth:.15,ceilingElevation:(level?.elevation??0)+(level?.height??3),wallOffset:.25,
        obstacles:furniture.filter(item=>item.levelId===room.levelId).map(item=>({id:item.id,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}))});
      const generated=mepDevices.filter(device=>device.properties?.some(property=>property.name==='GeneratedBy'&&property.value==='RCP layout')&&
        device.properties?.some(property=>property.name==='RoomId'&&property.value===room.id));
      const generatedIds=new Set(generated.map(device=>device.id));
      const replacements=ceilingLayoutToMepDevices(room.id,room.levelId,layout);
      const collisions=replacements.filter(device=>mepDevices.some(existing=>existing.id===device.id&&!generatedIds.has(existing.id)));
      if(collisions.length)throw new Error('Generated fixture IDs collide with existing MEP elements; change the room ID or remove the conflicting elements.');
      saveUndo();
      mepDevices=[...mepDevices.filter(device=>!generatedIds.has(device.id)),...replacements];
      project.mepDevices=mepDevices;
      status='RCP layout applied to BIM model · '+replacements.length+' luminaires · '+layout.unplacedFixtures+' unplaced';
    } catch(error) { status='RCP model placement unavailable · '+(error instanceof Error?error.message:'invalid room/lighting inputs'); }
  }
  function updateAccessibilityRule(key: keyof AccessibilityRuleSet, value: number) {
    if (!Number.isFinite(value) || value <= 0) { status='Accessibility threshold must be a positive finite value'; return; }
    accessibilityRules={...accessibilityRules,[key]:value};
  }
  function runSelectedRoomCirculation(room: Room) {
    try {
      const obstacles=furniture.filter(item=>item.levelId===room.levelId).map(item=>({id:item.id,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}));
      const result=planAccessibleRoute({start:{x:circulationStartX,y:circulationStartY},end:{x:circulationEndX,y:circulationEndY},
        clearWidth:accessibilityRules.minimumRouteClearWidth,cellSize:.05,boundary:room.polygon,obstacles},accessibilityRules);
      circulationRoute=result.route;circulationRouteRoomId=room.id;
      status=result.route.status==='routed'?'Circulation route generated · '+result.route.length.toFixed(2)+' m · clear width '+result.route.clearWidth.toFixed(2)+' m':'No route fits the configured clear width';
    } catch(error) { circulationRoute=null;circulationRouteRoomId=room.id;status='Circulation route unavailable · '+(error instanceof Error?error.message:'invalid route inputs'); }
  }
  function runBuildingCirculation(startRoom:Room) {
    const destination=rooms.find(room=>room.id===circulationDestinationRoomId);
    if(!destination){status='Choose a destination room for building-wide routing';return;}
    try{
      const result=routeBuildingCirculation({...project,walls,openings,rooms,furniture},{startRoomId:startRoom.id,endRoomId:destination.id,
        start:{x:circulationStartX,y:circulationStartY},end:{x:circulationEndX,y:circulationEndY},
        clearWidth:accessibilityRules.minimumRouteClearWidth,minimumDoorWidth:accessibilityRules.minimumDoorClearWidth,cellSize:.1});
      circulationRoute={status:result.status,points:result.points,length:result.length,clearWidth:result.clearWidth,visitedCells:result.visitedCells};
      circulationRouteRoomId=startRoom.id;
      status=result.status==='routed'?'Building route found · '+result.roomIds.length+' rooms · '+result.doorIds.length+' door portals · '+result.length.toFixed(2)+' m':(result.reason??'No continuous accessible route found');
    }catch(error){circulationRoute=null;circulationRouteRoomId=startRoom.id;status='Building route unavailable · '+(error instanceof Error?error.message:'invalid route inputs');}
  }
  function exportSelectedRoomCirculation(room: Room) {
    if(!circulationRoute||circulationRouteRoomId!==room.id)return;
    const rows:(string|number)[][]=[['Route status','Room','Length m','Clear width m','Visited cells'],
      [circulationRoute.status,room.name,circulationRoute.length.toFixed(3),circulationRoute.clearWidth,circulationRoute.visitedCells],
      ['Point','X m','Y m']];
    circulationRoute.points.forEach((point,index)=>rows.push([index+1,point.x.toFixed(3),point.y.toFixed(3)]));
    downloadCsv('architect-ai-'+room.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-circulation-route.csv',rows);
    status='Circulation route CSV exported';
  }
  function checkSelectedRoomTurningSpace(room: Room) {
    const center=room.polygon.reduce((sum,point)=>({x:sum.x+point.x/room.polygon.length,y:sum.y+point.y/room.polygon.length}),{x:0,y:0});
    const obstacles=furniture.filter(item=>item.levelId===room.levelId).map(item=>({id:item.id,polygon:furnitureFootprint({...item,parameters:item.parameters??{}})}));
    const result=checkTurningSpace(center,room.polygon,obstacles,accessibilityRules.turningCircleDiameter);
    turningSpaceResult=result.fits?'A '+accessibilityRules.turningCircleDiameter.toFixed(2)+' m turning circle fits at the room vertex-average centre.':'Turning circle does not fit at the room vertex-average centre; test another clear location.';
    status='Turning-space check completed · advisory, model centre only';
  }
  function detectRoomBoundaries() {
    saveUndo();
    const detected = detectRooms(walls.filter(w=>w.levelId===activeLevelId), 1);
    rooms = detected.map((r, i) => ({ ...r, name: rooms.find(old => old.id === r.id)?.name ?? ('Room ' + String(i + 1).padStart(2, '0')) }));
    project.rooms = rooms;
    tool = 'room';
    status = rooms.length ? ('Detected ' + rooms.length + ' enclosed room(s) · areas calculated') : 'No enclosed rooms found — close wall loops and detect again';
  }
  function onMove(event: PointerEvent) { cursor = svgToWorld(eventPoint(event)); }
  function onCanvasClick(event: MouseEvent) {
    const point = svgToWorld(eventPoint(event));
    if (tool === 'roof') {
      if(!firstPoint){firstPoint=point;status='Roof corner set · click opposite corner';}
      else{const dx=point.x-firstPoint.x,dy=point.y-firstPoint.y;if(Math.abs(dx)<.2||Math.abs(dy)<.2){status='Roof outline too small';return;}saveUndo();const level=project.levels.find(l=>l.id===activeLevelId);const roof:Roof={id:crypto.randomUUID(),name:roofForm==='gable'?'Gable roof':roofForm==='hip'?'Hip roof':'Single-slope roof',polygon:[firstPoint,{x:point.x,y:firstPoint.y},point,{x:firstPoint.x,y:point.y}],thickness:.15,pitchDegrees:20,slopeDirection:0,levelId:activeLevelId,elevationOffset:level?.height??3,form:roofForm,ridgeAxis:'x',overhang:roofForm==='single-plane'?0:.25};roofs=[...roofs,roof];project.roofs=roofs;firstPoint=null;selectedId=roof.id;status=(roofForm==='single-plane'?'Single-plane':roofForm==='gable'?'Gable':'Hip')+' roof placed · 20° pitch · 250 mm overhang where applicable';}
    } else if (tool === 'railing') {
      if(!firstPoint){firstPoint=point;status='Railing start set · click endpoint';}
      else{const length=distance(firstPoint,point);if(length<.1){status='Railing span too short';return;}saveUndo();const railing:Railing={id:crypto.randomUUID(),start:firstPoint,end:point,height:1.05,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:activeLevelId};railings=[...railings,railing];project.railings=railings;firstPoint=null;selectedId=railing.id;status='Railing placed · 1050 mm high · posts at 1000 mm';}
    } else if (tool === 'ramp') {
      saveUndo();const ramp:Ramp={id:crypto.randomUUID(),position:point,width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:activeLevelId};ramps=[...ramps,ramp];project.ramps=ramps;selectedId=ramp.id;status='Accessible ramp placed · 1:12 slope target';
    } else if (tool === 'stair') {
      saveUndo();const stair:Stair={id:crypto.randomUUID(),position:point,width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:activeLevelId};stairs=[...stairs,stair];project.stairs=stairs;selectedId=stair.id;status='Straight stair placed · 1200 mm wide · 16 risers';
    } else if (tool === 'mep-device') {
      const specs:Record<MEPDevice['kind'],{width:number;depth:number;height:number;elevation:number}>={
        ahu:{width:1.2,depth:.8,height:1.8,elevation:.3},vav:{width:.6,depth:.4,height:.3,elevation:2.4},diffuser:{width:.3,depth:.3,height:.12,elevation:2.7},'return-grille':{width:.3,depth:.3,height:.12,elevation:2.7},'plumbing-fixture':{width:.6,depth:.5,height:.8,elevation:0},sprinkler:{width:.05,depth:.05,height:.08,elevation:2.7},light:{width:.6,depth:.6,height:.08,elevation:2.7},'electrical-panel':{width:.6,depth:.2,height:1.2,elevation:.3},socket:{width:.08,depth:.05,height:.08,elevation:.3},sensor:{width:.08,depth:.08,height:.05,elevation:2.7},fan:{width:.5,depth:.5,height:.35,elevation:2.5},pump:{width:.7,depth:.5,height:.7,elevation:.2}};
      saveUndo();const spec=specs[mepDeviceKind];const device:MEPDevice={id:crypto.randomUUID(),name:mepDeviceKind.replaceAll('-',' '),kind:mepDeviceKind,system:mepSystem,position:point,...spec,rotation:0,levelId:activeLevelId};mepDevices=[...mepDevices,device];project.mepDevices=mepDevices;selectedId=device.id;status='MEP equipment placed · '+device.name+' · '+mepSystem;
    } else if (tool === 'mep-run') {
      if(!firstPoint){firstPoint=point;status='MEP service start set · click endpoint';}
      else{const span=distance(firstPoint,point);if(span<.1){status='MEP run too short';return;}saveUndo();const dims=mepRunKind==='duct'?{width:.4,height:.25}:mepRunKind==='pipe'?{width:.05,height:.05,diameter:.05}:mepRunKind==='cable-tray'?{width:.2,height:.05}:{width:.04,height:.04};const run:MEPRun={id:crypto.randomUUID(),name:mepRunKind+' '+(mepRuns.length+1),kind:mepRunKind,system:mepSystem,start:firstPoint,end:point,...dims,elevation:mepSystem==='hvac'?2.5:.3,levelId:activeLevelId};mepRuns=[...mepRuns,run];project.mepRuns=mepRuns;firstPoint=null;selectedId=run.id;status='MEP '+mepRunKind+' placed · '+span.toFixed(2)+' m';}
    } else if (tool === 'beam') {
      if(!firstPoint){firstPoint=point;status='Beam start set · click span endpoint';}
      else{const length=distance(firstPoint,point);if(length<.1){status='Beam span too short';return;}saveUndo();const level=project.levels.find(l=>l.id===activeLevelId);const beam:Beam={id:crypto.randomUUID(),start:firstPoint,end:point,width:.2,depth:.3,levelId:activeLevelId,elevationOffset:(level?.height??3)-.15};beams=[...beams,beam];project.beams=beams;firstPoint=null;selectedId=beam.id;status='Structural beam placed · 200 × 300 mm';}
    } else if (tool === 'column') {
      saveUndo();const level=project.levels.find(l=>l.id===activeLevelId);const column:Column={id:crypto.randomUUID(),position:point,shape:'rectangular',width:.3,depth:.3,height:level?.height??3,rotation:0,levelId:activeLevelId};columns=[...columns,column];project.columns=columns;selectedId=column.id;status='300 × 300 mm architectural column placed';
    } else if (tool === 'furniture') {
      saveUndo();
      const item=createFurniture(furnitureKind,point,activeLevelId);
      furniture=[...furniture,item]; project.furniture=furniture;
      status=FURNITURE_CATALOG[furnitureKind].name+' placed · '+item.width.toFixed(2)+' × '+item.depth.toFixed(2)+' m';
    } else if (tool === 'opening') {
      const nearest = [...walls].map(w => { const dx=w.end.x-w.start.x, dy=w.end.y-w.start.y, len=Math.hypot(dx,dy); const t=Math.max(0,Math.min(1,((point.x-w.start.x)*dx+(point.y-w.start.y)*dy)/(len*len||1))); const d=Math.hypot(point.x-(w.start.x+t*dx),point.y-(w.start.y+t*dy)); return {w,t,d,len}; }).filter(x=>x.w.levelId===activeLevelId&&x.d<0.5).sort((a,b)=>a.d-b.d)[0];
      if (!nearest) { status='Click within 0.5 m of a wall to place an opening'; return; }
      const width=openingKind==='door'?0.9:1.2, height=openingKind==='door'?2.1:1.2, sill=openingKind==='door'?0:0.9;
      if (nearest.len < width+0.15) { status='Selected wall is too short for this opening'; return; }
      saveUndo();
      openings=[...openings,{id:crypto.randomUUID(),wallId:nearest.w.id,kind:openingKind,offset:Math.max(width/2,Math.min(nearest.len-width/2,nearest.t*nearest.len)),width,height,sill}];
      status=openingKind==='door'?'Door placed · 900 × 2100 mm':'Window placed · 1200 × 1200 mm';
    } else if (tool === 'wall') {
      if (!firstPoint) {
        firstPoint = point;
        status = 'Choose the endpoint · Esc cancels';
      } else {
        if (distance(firstPoint, point) < 0.05) { status = 'Wall too short — choose a longer segment'; return; }
        saveUndo();
        walls = [...walls, { id: crypto.randomUUID(), start: firstPoint, end: point, thickness: 0.15, height: 3, levelId: activeLevelId }];
        firstPoint = null;
        selectedId = walls[walls.length - 1].id;
        status = `Wall added · ${(distance(walls[walls.length - 1].start, walls[walls.length - 1].end)).toFixed(2)} m`;
      }
    } else if (tool === 'grid') {
      if(!firstPoint){firstPoint=point;status='Grid axis: choose its second point';}
      else {if(distance(firstPoint,point)<0.05){status='Grid axis must be longer than 50 mm';return;}saveUndo();const name=String.fromCharCode(65+grids.length%26);grids=[...grids,{id:crypto.randomUUID(),name,start:firstPoint,end:point,bubble:name}];project.grids=grids;firstPoint=null;status='Grid axis '+name+' created';}
    } else if (tool === 'dimension') {
      if (!firstPoint) { firstPoint = point; status = 'Dimension: select second point · Esc cancels'; }
      else { if (distance(firstPoint,point)<0.001) { status='Dimension points too close'; return; } saveUndo(); dimensions=[...dimensions,{id:crypto.randomUUID(),start:firstPoint,end:point,offset:0.3,levelId:activeLevelId,type:'aligned',precision:2}]; project.dimensions=dimensions; firstPoint=null; status='Aligned dimension placed · '+distance(dimensions[dimensions.length-1].start,dimensions[dimensions.length-1].end).toFixed(2)+' m'; }
    } else {
      const hitDevice=[...mepDevices].reverse().find(item=>item.levelId===activeLevelId&&pointInPolygon(point,mepDeviceFootprint(item)));if(hitDevice){selectedId=hitDevice.id;tool='select';status='MEP device selected · '+hitDevice.name;return;}
    const hitRun=[...mepRuns].reverse().find(item=>item.levelId===activeLevelId&&pointInPolygon(point,mepRunFootprint(item)));if(hitRun){selectedId=hitRun.id;tool='select';status='MEP service run selected · '+hitRun.kind;return;}
    const hitRoof=[...roofs].reverse().find(roof=>pointInPolygon(point,roof.polygon));if(hitRoof){selectedId=hitRoof.id;tool='select';status='Roof selected · pitch/thickness editable via model batch';return;}
    const hitRailing=[...railings].reverse().find(railing=>pointInPolygon(point,railingFootprint(railing)));if(hitRailing){selectedId=hitRailing.id;tool='select';status='Railing selected · edit height/post spacing via model batch';return;}
    const hitRamp=[...ramps].reverse().find(ramp=>pointInPolygon(point,rampFootprint(ramp)));if(hitRamp){selectedId=hitRamp.id;tool='select';status='Ramp selected · slope and dimensions editable via model batch';return;}
    const hitStair=[...stairs].reverse().find(stair=>pointInPolygon(point,stairFootprint(stair)));if(hitStair){selectedId=hitStair.id;tool='select';status='Stair selected · edit run/rise/riser count via model batch';return;}
    const hitBeam=[...beams].reverse().find(beam=>pointInPolygon(point,beamFootprint(beam)));if(hitBeam){selectedId=hitBeam.id;tool='select';status='Beam selected · edit span and section via validated model batch';return;}
    const hitColumn=[...columns].reverse().find(column=>pointInPolygon(point,columnFootprint(column)));if(hitColumn){selectedId=hitColumn.id;tool='select';status='Column selected';return;}
    const hitFurniture=[...furniture].reverse().find(item=>pointInPolygon(point,furnitureFootprint({...item,parameters:item.parameters??{}})));
      if(hitFurniture){selectedId=hitFurniture.id;tool='select';status=FURNITURE_CATALOG[hitFurniture.kind].name+' selected · Q/E rotate · Delete remove';return;}
      const nearest = [...walls].reverse().find(w => {
        const a = worldToSvg(w.start), b = worldToSvg(w.end);
        const p = eventPoint(event);
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
        return Math.hypot(p.x-(a.x+t*dx), p.y-(a.y+t*dy)) < 12;
      });
      selectedId = nearest?.id ?? null;
      status = nearest ? 'Wall selected · Delete to remove' : 'Ready · Select a wall or choose Wall';
    }
  }
  function deleteSelected() {
    if (!selectedId) return;
    saveUndo();
    const deletingWall=walls.some(w=>w.id===selectedId);
    walls=walls.filter(w=>w.id!==selectedId);if(deletingWall)openings=openings.filter(o=>o.wallId!==selectedId);
    furniture=furniture.filter(item=>item.id!==selectedId);project.furniture=furniture;
    slabs=slabs.filter(slab=>slab.id!==selectedId);project.slabs=slabs;columns=columns.filter(column=>column.id!==selectedId);project.columns=columns;beams=beams.filter(beam=>beam.id!==selectedId);project.beams=beams;stairs=stairs.filter(stair=>stair.id!==selectedId);project.stairs=stairs;ramps=ramps.filter(ramp=>ramp.id!==selectedId);project.ramps=ramps;railings=railings.filter(railing=>railing.id!==selectedId);project.railings=railings;roofs=roofs.filter(roof=>roof.id!==selectedId);project.roofs=roofs;grids=grids.filter(axis=>axis.id!==selectedId);project.grids=grids;dimensions=dimensions.filter(dim=>dim.id!==selectedId);project.dimensions=dimensions;
    rooms=rooms.filter(room=>room.id!==selectedId);project.rooms=rooms;selectedId=null;status='Selected model element deleted';
  }
  function undo() {
    if (!undoStack.length) return;
    const previous=undoStack[undoStack.length-1];undoStack=undoStack.slice(0,-1);
    walls=previous.walls;openings=previous.openings;rooms=previous.rooms;furniture=previous.furniture;finishes=previous.finishes;dimensions=previous.dimensions;wallAssemblies=previous.wallAssemblies;grids=previous.grids;project.grids=grids;project.levels=previous.levels;project.sheets=previous.sheets;slabs=previous.slabs;project.slabs=slabs;columns=previous.columns;project.columns=columns;beams=previous.beams;project.beams=beams;stairs=previous.stairs;project.stairs=stairs;ramps=previous.ramps;project.ramps=ramps;railings=previous.railings;project.railings=railings;roofs=previous.roofs;project.roofs=roofs;mepDevices=previous.mepDevices;project.mepDevices=mepDevices;mepRuns=previous.mepRuns;project.mepRuns=mepRuns;activeLevelId=project.levels.some(level=>level.id===activeLevelId)?activeLevelId:(project.levels[0]?.id??'');project.wallAssemblies=wallAssemblies;project.dimensions=dimensions;project.rooms=rooms;project.furniture=furniture;project.finishes=finishes;selectedId=null;status='Undo complete';
  }
  function newProject() {
    saveUndo();project = createEmptyProject('Untitled interior'); activeLevelId=project.levels[0].id; walls = []; openings = []; rooms = []; furniture = []; finishes=[]; slabs=[]; project.slabs=[]; columns=[]; project.columns=[]; beams=[]; project.beams=[]; stairs=[]; project.stairs=[]; ramps=[]; project.ramps=[]; railings=[]; project.railings=[]; roofs=[]; project.roofs=[]; mepDevices=[]; project.mepDevices=[]; mepRuns=[]; project.mepRuns=[]; wallAssemblies=[]; project.wallAssemblies=[]; dimensions=[]; project.dimensions=[]; grids=[]; project.grids=[]; project.rooms = []; project.furniture = []; project.finishes=[]; firstPoint = null; selectedId = null; status = 'New project created';
  }
  function activeLevelProject():Project {
    const levelWalls=walls.filter(w=>w.levelId===activeLevelId),wallIds=new Set(levelWalls.map(w=>w.id));
    return {...project,walls:levelWalls,openings:openings.filter(o=>wallIds.has(o.wallId)),rooms:rooms.filter(r=>r.levelId===activeLevelId),furniture:furniture.filter(item=>item.levelId===activeLevelId),slabs:slabs.filter(slab=>slab.levelId===activeLevelId),columns:columns.filter(column=>column.levelId===activeLevelId),beams:beams.filter(beam=>beam.levelId===activeLevelId),stairs:stairs.filter(stair=>stair.levelId===activeLevelId),ramps:ramps.filter(ramp=>ramp.levelId===activeLevelId),railings:railings.filter(railing=>railing.levelId===activeLevelId),roofs:roofs.filter(roof=>roof.levelId===activeLevelId),mepDevices:mepDevices.filter(item=>item.levelId===activeLevelId),mepRuns:mepRuns.filter(item=>item.levelId===activeLevelId),dimensions:dimensions.filter(d=>d.levelId===activeLevelId),grids,wallAssemblies,finishes};
  }
  function exportSelectedWallElevation() {
    if(!selectedId||!walls.some(w=>w.id===selectedId))return;
    const svg=generateWallElevationSvg({...project,walls,openings,wallAssemblies,finishes},selectedId);
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-wall-elevation.svg';a.click();URL.revokeObjectURL(url);status='Selected wall elevation SVG exported';
  }
  function exportPlanDxf() {
    const dxf=generatePlanDxf(activeLevelProject());
    const blob=new Blob([dxf],{type:'application/dxf;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-plan.dxf';a.click();URL.revokeObjectURL(url);status='Active storey DXF exported · millimetre units';
  }
  function exportIfc() {
    const step=exportIfc4Step({...project,walls,openings,rooms,furniture,finishes,slabs,columns,beams,stairs,ramps,railings,roofs});
    const blob=new Blob([step],{type:'application/step;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-model.ifc';a.click();URL.revokeObjectURL(url);status='IFC4 STEP semantic exchange exported · review geometry completeness before coordination use';
  }
  function recordModelAudit(source: AuditSource, summary: string, commandCount: number, changedElementIds: string[]) {
    try { auditLog = appendAuditEntry(auditLog,{source,summary,commandCount,changedElementIds}); }
    catch { status='Model edit applied; audit record could not be stored'; }
  }
  function exportAuditHistory() {
    const csv=auditHistoryCsv(auditLog);const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-model-audit.csv';a.click();URL.revokeObjectURL(url);status='Local model change history exported';
  }
  async function requestAiModelProposal() {
    const userPrompt=prompt('Describe the BIM model change you want the AI to propose. The current project snapshot will be sent to the selected provider.');
    if(userPrompt===null||!userPrompt.trim())return;
    aiBusy=true;status='Requesting AI proposal · project context is being sent to '+aiProvider;
    try {
      const snapshot={...project,walls,openings,rooms,furniture,finishes,slabs,columns,beams,stairs,ramps,railings,roofs,mepDevices,mepRuns,dimensions,grids,wallAssemblies};
      const response=await fetch('/api/ai/propose',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider:aiProvider,prompt:userPrompt,project:snapshot})});
      const data=await response.json() as {error?:string;message?:string;commands?:unknown[];preview?:{commandCount:number;changedElementIds:string[]}};
      if(!response.ok)throw new Error(data.error??'AI proposal request failed.');
      if(!Array.isArray(data.commands)||!data.preview)throw new Error('AI response did not contain a validated command preview.');
      if(data.commands.length===0){status=data.message||'AI returned no model changes';return;}
      const summary=(data.message??'AI model change proposal').slice(0,500);
      const changes=data.preview.changedElementIds.slice(0,20).join(', ');
      if(!confirm('AI proposal:\n'+summary+'\n\nValidated commands: '+data.preview.commandCount+'\nChanged elements: '+changes+'\n\nApply this transaction?')){status='AI proposal discarded · no model changes applied';return;}
      const result=applyModelTransaction(snapshot,data.commands as ModelCommand[]);
      saveUndo();project=result.project;walls=result.project.walls;openings=result.project.openings;rooms=result.project.rooms;furniture=result.project.furniture;finishes=result.project.finishes;slabs=result.project.slabs??[];columns=result.project.columns??[];beams=result.project.beams??[];stairs=result.project.stairs??[];ramps=result.project.ramps??[];railings=result.project.railings??[];roofs=result.project.roofs??[];mepDevices=result.project.mepDevices??[];mepRuns=result.project.mepRuns??[];dimensions=result.project.dimensions??[];grids=result.project.grids??[];wallAssemblies=result.project.wallAssemblies??[];
      recordModelAudit('ai-proposal',userPrompt,result.commandCount,result.changedElementIds);
      status='AI-proposed BIM transaction applied · '+result.commandCount+' commands · undo available';
    } catch(error) { status='AI proposal unavailable · '+(error instanceof Error?error.message:'provider or validation error'); }
    finally { aiBusy=false; }
  }
  function runValidatedModelBatch() {
    const raw=prompt('Paste a JSON array of supported model commands (reference: docs/MODEL_BATCH_COMMANDS.md). The batch is validated before application.','[]');
    if(raw===null)return;
    let commands:ModelCommand[];
    try { commands=JSON.parse(raw) as ModelCommand[];if(!Array.isArray(commands)||commands.length===0)throw new Error('Expected a non-empty JSON array.'); }
    catch(error){status='Command JSON invalid · '+(error instanceof Error?error.message:'parse error');return;}
    try {
      const base={...project,walls,openings,rooms,furniture,finishes,slabs,columns,beams,stairs,ramps,railings,roofs,dimensions,grids,wallAssemblies};
      const result=applyModelTransaction(base,commands);
      if(!confirm('Validated '+result.commandCount+' command(s). Changed: '+result.changedElementIds.join(', ')+'. Apply this transaction?')){status='Validated model batch discarded';return;}
      saveUndo();project=result.project;walls=result.project.walls;openings=result.project.openings;rooms=result.project.rooms;furniture=result.project.furniture;finishes=result.project.finishes;slabs=result.project.slabs??[];columns=result.project.columns??[];beams=result.project.beams??[];stairs=result.project.stairs??[];ramps=result.project.ramps??[];railings=result.project.railings??[];roofs=result.project.roofs??[];dimensions=result.project.dimensions??[];grids=result.project.grids??[];wallAssemblies=result.project.wallAssemblies??[];
      recordModelAudit('manual-batch','Manual JSON model batch',result.commandCount,result.changedElementIds);
      status='Validated model transaction applied · '+result.commandCount+' commands · undo available';
    } catch(error){status='Model batch rejected · '+(error instanceof Error?error.message:'validation failed');}
  }
  function exportSectionSvg() {
    const raw=prompt('Section cut line in model coordinates (metres): x1,y1;x2,y2','0,0;5,0');
    if(!raw)return;
    const parts=raw.split(';').map(pair=>pair.split(',').map(Number));
    if(parts.length!==2||parts.some(p=>p.length!==2||p.some(v=>!Number.isFinite(v)))){status='Section coordinates invalid · use x1,y1;x2,y2';return;}
    const [start,end]=parts as [[number,number],[number,number]];
    const model={...activeLevelProject(),walls,openings,rooms,furniture,finishes,slabs};
    const svg=generateSectionSvg(model,{start:{x:start[0],y:start[1]},end:{x:end[0],y:end[1]},name:'Section A-A'});
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-section-A-A.svg';a.click();URL.revokeObjectURL(url);status='Diagrammatic model-intersection section exported · verify cut geometry';
  }
  function exportConstructionSet() {
    const snapshot={...project,walls,openings,rooms,furniture,finishes,slabs,columns,beams,stairs,ramps,railings,roofs,mepDevices,mepRuns,dimensions,grids,wallAssemblies};
    const result=generateConstructionSet(snapshot,{revision:'00',status:'FOR COORDINATION'});
    if(result.warnings.length&&!confirm('Drawing set QA notes:\\n'+result.warnings.join('\\n')+'\\n\\nContinue to print?'))return;
    const printWindow=window.open('','_blank');
    if(!printWindow){
      const blob=new Blob([result.html],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='architect-ai-construction-set.html';a.click();URL.revokeObjectURL(url);
      status='Popup blocked · drawing set HTML downloaded; open it and choose Print / Save as PDF';
      return;
    }
    printWindow.document.open();printWindow.document.write(result.html);printWindow.document.close();
    status='Drawing set prepared · browser print dialog will allow Save as PDF';
    window.setTimeout(()=>{if(!printWindow.closed){printWindow.focus();printWindow.print();}},500);
  }
  function exportPlanSvg() {
    const svg=generatePlanSvg(activeLevelProject());
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='architect-ai-plan.svg';a.click();URL.revokeObjectURL(url);status='Vector plan SVG exported';
  }
  function triggerProjectImport(){importFileInput?.click();}
  async function importProjectFile(event:Event){
    const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];if(!file)return;
    try{
      const imported=parseProjectJson(await file.text()),data=imported.project;
      const issues=imported.issues,errors=issues.filter(issue=>issue.severity==='error');
      if(errors.length&&!confirm('Imported model has '+errors.length+' validation error(s). Load it for repair?\\n'+errors.slice(0,5).map(i=>i.message).join('\\n')))return;
      saveUndo();project=data;walls=data.walls;openings=data.openings??[];rooms=data.rooms??[];furniture=data.furniture??[];finishes=data.finishes??[];slabs=data.slabs??[];columns=data.columns??[];beams=data.beams??[];stairs=data.stairs??[];ramps=data.ramps??[];railings=data.railings??[];roofs=data.roofs??[];mepDevices=data.mepDevices??[];mepRuns=data.mepRuns??[];dimensions=data.dimensions??[];grids=data.grids??[];wallAssemblies=data.wallAssemblies??[];activeLevelId=data.levels[0]?.id??'';selectedId=null;firstPoint=null;
      status='Project imported · '+issues.length+' validation issue(s) · '+file.name;
    }catch(error){status='Project import failed · '+(error instanceof Error?error.message:'file read/parse error');}
    finally{input.value='';}
  }
  function exportProject() {
    const payload = { ...project, walls, openings, rooms, furniture, finishes, slabs, columns, beams, stairs, ramps, railings, roofs, dimensions, grids, wallAssemblies, updatedAt: new Date().toISOString() };
    const blob = new Blob([serializeProjectJson(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'architect-ai-project.json'; a.click(); URL.revokeObjectURL(url);
    status = 'Project JSON exported';
  }
  function handleKey(event: KeyboardEvent) {
    if (event.key.toLowerCase() === 'w') { tool = 'wall'; firstPoint = null; status = 'Wall tool active'; }
    if (event.key.toLowerCase() === 'o') { tool='opening'; firstPoint=null; status='Click a wall to place opening'; }
    if (event.key.toLowerCase() === 'r') { detectRoomBoundaries(); }
    if (event.key.toLowerCase() === 'g') { tool='grid'; firstPoint=null; status='Grid tool active · click two axis points'; }
    if (event.key.toLowerCase() === 'd') { tool='dimension'; firstPoint=null; status='Dimension tool active · click two points'; }
    if (event.key.toLowerCase() === 'f') { tool='furniture'; firstPoint=null; status='Choose furniture preset, then click to place'; }
    if(event.key.toLowerCase()==='q')rotateSelectedFurniture(-Math.PI/12);
    if(event.key.toLowerCase()==='e')rotateSelectedFurniture(Math.PI/12);
    if (event.key.toLowerCase() === 'v') { tool = 'select'; firstPoint = null; status = 'Select tool active'; }
    if (event.key === 'Escape') { firstPoint = null; status = 'Wall command cancelled'; }
    if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); }
  }
  $: wallLength = selectedId ? (walls.find(w => w.id === selectedId) ? distance(walls.find(w => w.id === selectedId)!.start, walls.find(w => w.id === selectedId)!.end) : 0) : 0;
  $: visibleWalls = walls.filter(w=>w.levelId===activeLevelId);
  $: visibleFurniture = furniture.filter(item=>item.levelId===activeLevelId);
  $: visibleColumns = columns.filter(column=>column.levelId===activeLevelId);
  $: columnSvg = visibleColumns.map(column=>({...column,fp:columnFootprint(column).map(p=>worldToSvg(p))}));
  $: visibleBeams = beams.filter(beam=>beam.levelId===activeLevelId);
  $: beamSvg = visibleBeams.map(beam=>({...beam,fp:beamFootprint(beam).map(p=>worldToSvg(p))}));
  $: visibleStairs = stairs.filter(stair=>stair.levelId===activeLevelId);
  $: stairSvg = visibleStairs.map(stair=>({...stair,fp:stairFootprint(stair).map(p=>worldToSvg(p))}));
  $: visibleRamps = ramps.filter(ramp=>ramp.levelId===activeLevelId);
  $: rampSvg = visibleRamps.map(ramp=>({...ramp,fp:rampFootprint(ramp).map(p=>worldToSvg(p))}));
  $: visibleRailings = railings.filter(railing=>railing.levelId===activeLevelId);
  $: railingSvg = visibleRailings.map(railing=>({...railing,fp:railingFootprint(railing).map(p=>worldToSvg(p))}));
  $: visibleRoofs = roofs.filter(roof=>roof.levelId===activeLevelId);
  $: visibleMepDevices = mepDevices.filter(item=>item.levelId===activeLevelId);
  $: mepDeviceSvg = visibleMepDevices.map(item=>({...item,fp:mepDeviceFootprint(item).map(worldToSvg)}));
  $: visibleMepRuns = mepRuns.filter(item=>item.levelId===activeLevelId);
  $: mepRunSvg = visibleMepRuns.map(item=>({...item,fp:mepRunFootprint(item).map(worldToSvg)}));
  $: roofSvg = visibleRoofs.map(roof=>({...roof,fp:roof.polygon.map(p=>worldToSvg(p))}));
  $: circulationSvg = circulationRoute&&circulationRoute.status==='routed'&&rooms.some(room=>room.id===circulationRouteRoomId&&room.levelId===activeLevelId)?circulationRoute.points.map(worldToSvg):[];
  $: wallSvg = visibleWalls.map(w => ({ ...w, a: worldToSvg(w.start), b: worldToSvg(w.end) }));
  $: dimensionSvg = dimensions.filter(d=>d.levelId===activeLevelId).map(d => ({ ...d, a: worldToSvg(d.start), b: worldToSvg(d.end), line: dimensionLinePoints(d), label: formatLength(measuredDimension(d), project.units, d.precision ?? 2) }));
  $: gridSvg = grids.map(g => ({...g,a:worldToSvg(g.start),b:worldToSvg(g.end),label:worldToSvg(gridLabelPosition(g))}));
  $: ghostStart = firstPoint ? worldToSvg(firstPoint) : null;
  $: ghostEnd = cursor ? worldToSvg(cursor) : null;
</script>

<svelte:head>
  <title>Architect AI BIM Studio — Plan</title>
  <meta name="description" content="Precision-first interior architecture and BIM workspace." />
</svelte:head>

<svelte:window onkeydown={handleKey} />

<div class="app">
  <header class="bar">
    <a class="brand" href="/" aria-label="Architect AI BIM Studio"><span class="logo">A<span>.</span></span><span><b>ARCHITECT AI</b><small>BIM STUDIO</small></span></a>
    <div class="project-name"><span class="green"></span><input aria-label="Project name" bind:value={project.name} /><small>LOCAL PROJECT</small></div>
    <div class="head-actions"><input bind:this={importFileInput} type="file" accept=".json,application/json" onchange={importProjectFile} hidden/><button class="quiet" onclick={triggerProjectImport}>Import JSON ↗</button><button class="quiet" onclick={undo} disabled={!undoStack.length}>↶ Undo</button><button class="quiet" onclick={exportPlanSvg}>Plan SVG ↗</button><button class="quiet" onclick={exportPlanDxf}>Plan DXF ↗</button><button class="quiet" onclick={exportSectionSvg}>Section SVG ↗</button><button class="gold" onclick={exportConstructionSet}>Drawing set · PDF ↗</button><button class="quiet" onclick={exportOpeningSchedule}>Openings CSV ↗</button><button class="quiet" onclick={exportColumnSchedule}>Columns CSV ↗</button><button class="quiet" onclick={exportBeamSchedule}>Beams CSV ↗</button><button class="quiet" onclick={exportStairSchedule}>Stairs CSV ↗</button><button class="quiet" onclick={exportRampSchedule}>Ramps CSV ↗</button><button class="quiet" onclick={exportRailingSchedule}>Rails CSV ↗</button><button class="quiet" onclick={exportRoofSchedule}>Roofs CSV ↗</button><button class="quiet" onclick={exportMepSchedule}>MEP CSV ↗</button><button class="quiet" onclick={runValidatedModelBatch}>Model batch ↗</button><button class="quiet" onclick={exportIfc}>IFC4 ↗</button><button class="gold" onclick={exportProject}>Export project ↗</button></div>
  </header>

  <div class="layout">
    <aside class="left">
      <div class="panel-title">DESIGN TOOLS <span>01</span></div>
      <button class:active={tool === 'select'} class="tool" onclick={() => { tool = 'select'; firstPoint = null; status = 'Select a wall'; }}><span class="tool-icon">↖</span><span><b>Select</b><small>Inspect model elements</small></span><kbd>V</kbd></button>
      <button class:active={tool === 'wall'} class="tool" onclick={() => { tool = 'wall'; selectedId = null; status = 'Click start point, then endpoint'; }}><span class="tool-icon">╱</span><span><b>Wall</b><small>Draw measured walls</small></span><kbd>W</kbd></button>
      <button class:active={tool === 'opening'} class="tool" onclick={() => {tool='opening';firstPoint=null;status='Click a wall to place opening';}}><span class="tool-icon">▱</span><span><b>Opening</b><small>Place doors & windows</small></span><kbd>O</kbd></button><div class="opening-pick"><button class:chosen={openingKind==='door'} onclick={()=>openingKind='door'}>Door</button><button class:chosen={openingKind==='window'} onclick={()=>openingKind='window'}>Window</button></div>
      <button class:active={tool === 'grid'} class="tool" onclick={()=>{tool='grid';firstPoint=null;status='Grid tool · click two points';}}><span class="tool-icon">⌗</span><span><b>Grid axis</b><small>Place reference grid</small></span><kbd>G</kbd></button>
      <button class:active={tool === 'column'} class="tool" onclick={()=>{tool='column';firstPoint=null;status='Column tool · click to place 300 mm structural column';}}><span class="tool-icon">▣</span><span><b>Column</b><small>Place structural column</small></span></button>
      <button class:active={tool === 'beam'} class="tool" onclick={()=>{tool='beam';firstPoint=null;status='Beam tool · click start then endpoint';}}><span class="tool-icon">━</span><span><b>Beam</b><small>Place structural beam</small></span></button>
      <button class:active={tool === 'stair'} class="tool" onclick={()=>{tool='stair';firstPoint=null;status='Stair tool · click to place straight flight';}}><span class="tool-icon">▤</span><span><b>Stair</b><small>Place straight flight</small></span></button>
      <button class:active={tool === 'ramp'} class="tool" onclick={()=>{tool='ramp';firstPoint=null;status='Ramp tool · click to place a 1:12 target ramp';}}><span class="tool-icon">▱</span><span><b>Ramp</b><small>Place sloped access run</small></span></button>
      <button class:active={tool === 'railing'} class="tool" onclick={()=>{tool='railing';firstPoint=null;status='Railing tool · click start then endpoint';}}><span class="tool-icon">╫</span><span><b>Railing</b><small>Draw guard / handrail run</small></span></button>
      <div class="mep-tool"><label>MEP system<select bind:value={mepSystem}><option value="hvac">HVAC</option><option value="plumbing">Plumbing</option><option value="electrical">Electrical</option><option value="fire-protection">Fire protection</option><option value="lighting">Lighting</option><option value="data">Data</option></select></label><label>Equipment family<select bind:value={mepDeviceKind}>{#each ['ahu','vav','diffuser','return-grille','plumbing-fixture','sprinkler','light','electrical-panel','socket','sensor','fan','pump'] as kind}<option value={kind}>{kind.replaceAll('-',' ')}</option>{/each}</select></label><button class:active={tool==='mep-device'} class="tool" onclick={()=>{tool='mep-device';firstPoint=null;status='MEP equipment · click location to place';}}><span class="tool-icon">▣</span><span><b>MEP equipment</b><small>Place selected equipment type</small></span></button><label>Service run<select bind:value={mepRunKind}><option value="duct">Duct</option><option value="pipe">Pipe</option><option value="conduit">Conduit</option><option value="cable-tray">Cable tray</option></select></label><button class:active={tool==='mep-run'} class="tool" onclick={()=>{tool='mep-run';firstPoint=null;status='MEP run · click start then endpoint';}}><span class="tool-icon">━</span><span><b>MEP service run</b><small>Draw selected service line</small></span></button></div>
      <div class="roof-tool"><label>Roof geometry<select aria-label="Roof geometry" bind:value={roofForm}><option value="single-plane">Single plane</option><option value="gable">Gable roof</option><option value="hip">Hip roof</option></select></label><button class:active={tool === 'roof'} class="tool" onclick={()=>{tool='roof';firstPoint=null;status='Roof tool · click opposite footprint corners';}}><span class="tool-icon">⌂</span><span><b>Roof</b><small>Place selected roof form</small></span></button></div>
      <button class:active={tool === 'dimension'} class="tool" onclick={()=>{tool='dimension';firstPoint=null;status='Dimension tool · click two points';}}><span class="tool-icon">↔</span><span><b>Dimension</b><small>Place aligned measurement</small></span><kbd>D</kbd></button>
      <div class="level-manager"><label>Active storey<select aria-label="Active storey" bind:value={activeLevelId}>{#each project.levels as level}<option value={level.id}>{level.name} · {level.elevation.toFixed(2)} m</option>{/each}</select></label><input aria-label="New storey name" placeholder="New storey name" bind:value={levelDraftName}/><button onclick={addBuildingLevel}>＋ Add level (+3 m)</button></div>
      <button class:active={tool === 'room'} class="tool" onclick={detectRoomBoundaries}><span class="tool-icon">▦</span><span><b>Rooms</b><small>Detect enclosed spaces</small></span><kbd>R</kbd></button>
      <div class="panel-title settings-title">FURNITURE PRESETS</div>
      <div class="furniture-pick">
        {#each Object.values(FURNITURE_CATALOG) as preset}
          <button class:chosen={furnitureKind===preset.kind} onclick={()=>{furnitureKind=preset.kind;tool='furniture';firstPoint=null;status='Click in plan to place '+preset.name;}}>{preset.name}</button>
        {/each}
      </div>
      <div class="panel-title settings-title">SNAPPING</div>
      <label class="setting"><span>Grid snap <small>250 mm increments</small></span><input type="checkbox" bind:checked={snap} /></label>
      <label class="setting"><span>Grid visibility</span><input type="checkbox" bind:checked={grid} /></label>
      <div class="panel-title settings-title">LEVELS <button class="tiny">＋</button></div>
      <div class="level"><span class="level-icon">⌂</span><span><b>Ground Floor</b><small>Elevation 0.000 m</small></span><span class="active-dot"></span></div>
      <div class="ai-tools"><label>AI provider<select bind:value={aiProvider}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option></select></label><button onclick={requestAiModelProposal} disabled={aiBusy}>{aiBusy?'Requesting proposal…':'Propose model edits with AI ↗'}</button><small>Provider keys stay server-side. Project geometry and properties are sent to the selected provider when invoked. Every edit requires validation and approval.</small></div>
      <div class="side-bottom"><div class="tiny-label">MODEL STATUS</div><div class="model-status"><span></span> Geometry engine online</div><small>Changes are in this browser session until exported.</small></div>
    </aside>

    <main class="main">
      <div class="toolbar">
        <div class="view-label"><span class="view-icon">⌗</span><b>FLOOR PLAN</b><span class="slash">/</span><small>{project.levels.find(level=>level.id===activeLevelId)?.name??'STOREY'}</small></div>
        <div class="mode-switch"><button class:chosen={viewMode === '2d'} onclick={() => viewMode = '2d'}>2D</button><button class:chosen={viewMode === '3d'} onclick={() => viewMode = '3d'}>3D</button></div><div class="toolbar-right"><label class="unit">DISPLAY UNITS <select aria-label="Project display units" bind:value={project.units}><option value="mm">mm</option><option value="cm">cm</option><option value="m">m</option><option value="ft">ft</option><option value="in">in</option></select></label><button class="square" onclick={() => zoom = Math.min(zoom * 1.2, 240)}>＋</button><button class="square" onclick={() => zoom = Math.max(zoom / 1.2, 40)}>－</button><button class="square" onclick={() => zoom = 100}>⌖</button></div>
      </div>
      <section class="drawing">
        {#if viewMode === '3d'}<ModelViewport {walls} {openings} {furniture} {finishes} {slabs} {columns} {beams} {stairs} {ramps} {railings} {roofs} {mepDevices} {mepRuns} levels={project.levels} />{/if}<div class="drawing-corner">MODEL SPACE <span>·</span> 2D</div>
        <svg bind:this={canvas} viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid meet" class="canvas" class:grid-on={grid} class:invisible={viewMode === '3d'} onpointermove={onMove} onclick={onCanvasClick} onkeydown={handleKey} tabindex="0" role="application" aria-label="Interactive floor plan editor">
          <defs>
            <pattern id="smallGrid" width={zoom * .25} height={zoom * .25} patternUnits="userSpaceOnUse" x={600 % (zoom*.25)} y={360 % (zoom*.25)}><path d="M 0 0 H 100 V 100" fill="none" stroke="#272931" stroke-width="0.7" /></pattern>
            <pattern id="majorGrid" width={zoom} height={zoom} patternUnits="userSpaceOnUse" x={600 % zoom} y={360 % zoom}><path d="M 0 0 H 400 V 400" fill="none" stroke="#343640" stroke-width="1" /></pattern>
          </defs>
          {#if grid}<rect width="1200" height="720" fill="url(#smallGrid)" /><rect width="1200" height="720" fill="url(#majorGrid)" />{/if}
          <line x1="0" y1="360" x2="1200" y2="360" stroke="#6c4d3c" stroke-opacity=".55" stroke-width="1"/><line x1="600" y1="0" x2="600" y2="720" stroke="#4a6074" stroke-opacity=".5" stroke-width="1"/>
          <g transform="translate(600 360)"><text x="12" y="-10" fill="#a27d5c" font-size="10">X</text><text x="10" y="22" fill="#7593ac" font-size="10">Y</text></g>
          {#each slabs.filter(slab=>slab.levelId===activeLevelId) as slab (slab.id)}<polygon points={slab.polygon.map(p=>{const q=worldToSvg(p);return q.x+','+q.y;}).join(' ')} fill={finishes.find(f=>f.id===slab.finishId)?.colorHex??'#c8c0b2'} fill-opacity=".48" stroke={selectedId===slab.id?'#e5bd7d':'#a39a8b'} stroke-width="2" onclick={(event)=>{event.stopPropagation();selectedId=slab.id;tool='select';status=slab.name+' selected';}}/>{/each}
          {#if circulationSvg.length>1}<polyline points={circulationSvg.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#e4bd7d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 5" pointer-events="none"/>{#each circulationSvg as point,i}<circle cx={point.x} cy={point.y} r={i===0||i===circulationSvg.length-1?7:3} fill="#e4bd7d" pointer-events="none"/>{/each}{/if}
          {#each mepRunSvg as run (run.id)}<polygon points={run.fp.map(p=>p.x+','+p.y).join(' ')} fill={run.system==='hvac'?'#4f8497':run.system==='plumbing'?'#4f9da8':run.system==='electrical'?'#b18a50':run.system==='fire-protection'?'#b75d58':'#8b7ab5'} fill-opacity=".55" stroke={selectedId===run.id?'#e5bd7d':'#657d88'} stroke-width="2" onclick={(event)=>{event.stopPropagation();selectedId=run.id;tool='select';status='MEP service run selected';}} pointer-events="visiblePainted"/>{/each}{#each mepDeviceSvg as device (device.id)}<polygon points={device.fp.map(p=>p.x+','+p.y).join(' ')} fill="#7e9b9d" fill-opacity=".8" stroke={selectedId===device.id?'#e5bd7d':'#34535a'} stroke-width="2" onclick={(event)=>{event.stopPropagation();selectedId=device.id;tool='select';status='MEP equipment selected';}} pointer-events="visiblePainted"/>{/each}
          {#each roofSvg as roof (roof.id)}<polygon points={roof.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===roof.id?'#e5bd7d':'#8b8d9c'} fill-opacity=".35" stroke="#aaaabd" stroke-width="2" onclick={(event)=>{event.stopPropagation();selectedId=roof.id;tool='select';status='Roof selected';}}/>{/each}
          {#each railingSvg as railing (railing.id)}<polygon points={railing.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===railing.id?'#e5bd7d':'#c3a77c'} fill-opacity=".75" stroke="#c9a66b" stroke-width="1.5" onclick={(event)=>{event.stopPropagation();selectedId=railing.id;tool='select';status='Railing selected';}}/>{/each}
          {#each rampSvg as ramp (ramp.id)}<polygon points={ramp.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===ramp.id?'#e5bd7d':'#7d9f9b'} fill-opacity=".65" stroke="#c9d7d2" stroke-width="1.5" onclick={(event)=>{event.stopPropagation();selectedId=ramp.id;tool='select';status='Ramp selected';}}/>{/each}
          {#each stairSvg as stair (stair.id)}<polygon points={stair.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===stair.id?'#e5bd7d':'#b7b2a8'} fill-opacity=".55" stroke="#e1d7c6" stroke-width="1.5" onclick={(event)=>{event.stopPropagation();selectedId=stair.id;tool='select';status='Stair selected';}}/>{@const pa=worldToSvg(stair.position)}{#each Array.from({length:stair.risers},(_,i)=>i) as i}<line x1={pa.x+Math.cos(stair.rotation)*stair.run*i/stair.risers*zoom} y1={pa.y-Math.sin(stair.rotation)*stair.run*i/stair.risers*zoom} x2={pa.x+Math.cos(stair.rotation)*stair.run*(i+1)/stair.risers*zoom} y2={pa.y-Math.sin(stair.rotation)*stair.run*(i+1)/stair.risers*zoom} stroke="#77736a" stroke-width="1" pointer-events="none"/>{/each}{/each}
          {#each beamSvg as beam (beam.id)}<polygon points={beam.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===beam.id?'#e5bd7d':'#9b9da5'} fill-opacity=".85" stroke="#d8d9df" stroke-width="1.5" onclick={(event)=>{event.stopPropagation();selectedId=beam.id;tool='select';status='Beam selected';}} pointer-events="visiblePainted"/>{/each}
          {#each columnSvg as column (column.id)}<polygon points={column.fp.map(p=>p.x+','+p.y).join(' ')} fill={selectedId===column.id?'#e5bd7d':'#b8b8bd'} fill-opacity=".85" stroke="#e1e1e4" stroke-width="2" onclick={(event)=>{event.stopPropagation();selectedId=column.id;tool='select';status='Column selected';}}/><text x={worldToSvg(column.position).x} y={worldToSvg(column.position).y+3} text-anchor="middle" fill="#25262b" font-size="9" pointer-events="none">C</text>{/each}
          {#each visibleFurniture as item (item.id)}
            {@const fp=furnitureFootprint({...item,parameters:item.parameters??{}}).map(p=>worldToSvg(p))}
            <polygon points={fp.map(p=>p.x+','+p.y).join(' ')} fill="#8caeaa" fill-opacity=".24" stroke="#8caeaa" stroke-width="2" pointer-events="none" />
            {@const center=worldToSvg(item.position)}
            <text x={center.x} y={center.y+4} fill="#d3e3dc" font-size="10" text-anchor="middle" pointer-events="none">{FURNITURE_CATALOG[item.kind].name}</text>
          {/each}
          {#each rooms as room (room.id)}
            <polygon points={room.polygon.map(p => { const q=worldToSvg(p); return q.x + ',' + q.y; }).join(' ')} fill="#c9a66b" fill-opacity=".09" stroke="#c9a66b" stroke-opacity=".65" stroke-width="1.5" stroke-dasharray="5 4" pointer-events="none" />
            {@const centroid = worldToSvg({x:room.polygon.reduce((s,p)=>s+p.x,0)/room.polygon.length,y:room.polygon.reduce((s,p)=>s+p.y,0)/room.polygon.length})}
            <text x={centroid.x} y={centroid.y} fill="#e0c18a" font-size="13" text-anchor="middle" pointer-events="none">{room.name}</text>
            <text x={centroid.x} y={centroid.y+16} fill="#b7a17e" font-size="10" text-anchor="middle" pointer-events="none">{room.area.toFixed(2)} m²</text>
          {/each}
          {#each dimensionSvg as dimension (dimension.id)}
            {@const da=worldToSvg(dimension.line.start)}{@const db=worldToSvg(dimension.line.end)}
            <line x1={dimension.a.x} y1={dimension.a.y} x2={da.x} y2={da.y} stroke="#9ba7a5" stroke-width="1" stroke-dasharray="3 3" pointer-events="none"/>
            <line x1={dimension.b.x} y1={dimension.b.y} x2={db.x} y2={db.y} stroke="#9ba7a5" stroke-width="1" stroke-dasharray="3 3" pointer-events="none"/>
            <line x1={da.x} y1={da.y} x2={db.x} y2={db.y} stroke="#9ba7a5" stroke-width="1.4" pointer-events="none"/>
            <line x1={da.x-4} y1={da.y-4} x2={da.x+4} y2={da.y+4} stroke="#9ba7a5" stroke-width="1.5" pointer-events="none"/>
            <line x1={db.x-4} y1={db.y-4} x2={db.x+4} y2={db.y+4} stroke="#9ba7a5" stroke-width="1.5" pointer-events="none"/>
            <text x={(da.x+db.x)/2} y={(da.y+db.y)/2-6} fill="#c7d2ce" font-size="12" text-anchor="middle" stroke="#14151a" stroke-width="3" paint-order="stroke" pointer-events="none">{dimension.label}</text>
          {/each}
          {#each gridSvg as axis (axis.id)}<g onclick={(event)=>{event.stopPropagation();selectedId=axis.id;tool="select";status="Grid axis "+axis.name+" selected";}}><line x1={axis.a.x} y1={axis.a.y} x2={axis.b.x} y2={axis.b.y} stroke={selectedId===axis.id?"#d4b17a":"#7597a0"} stroke-width="1.2" stroke-dasharray="8 5"/><circle cx={axis.a.x} cy={axis.a.y} r="11" fill="#24353a" stroke="#7597a0"/><text x={axis.a.x} y={axis.a.y+3} text-anchor="middle" fill="#b8d2d8" font-size="10">{axis.bubble??axis.name}</text><text x={axis.label.x} y={axis.label.y} fill="#7597a0" font-size="10">{axis.name}</text></g>{/each}
          {#each wallSvg as wall (wall.id)}
            <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke={selectedId === wall.id ? '#e4bd7d' : (finishes.find(f=>f.id===wall.finishId)?.colorHex ?? '#d9d6ce')} stroke-width={Math.max(wall.thickness * zoom, 7)} stroke-linecap="square" />
            <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke={selectedId === wall.id ? '#f6dba8' : '#85858a'} stroke-width="1.2" />
            {#if selectedId === wall.id}
              <circle cx={wall.a.x} cy={wall.a.y} r="5" fill="#c9a66b"/><circle cx={wall.b.x} cy={wall.b.y} r="5" fill="#c9a66b"/>
              <text x={(wall.a.x+wall.b.x)/2+8} y={(wall.a.y+wall.b.y)/2-12} fill="#e5c48b" font-size="13">{distance(wall.start, wall.end).toFixed(2)} m</text>
            {/if}
          {/each}
          {#each openings.filter(o=>walls.find(w=>w.id===o.wallId)?.levelId===activeLevelId) as opening (opening.id)}
            {@const ow = walls.find(w => w.id === opening.wallId)}
            {#if ow}
              {@const len = distance(ow.start, ow.end)}
              {@const t = opening.offset / (len || 1)}
              {@const center = worldToSvg({x:ow.start.x+(ow.end.x-ow.start.x)*t,y:ow.start.y+(ow.end.y-ow.start.y)*t})}
              <circle cx={center.x} cy={center.y} r={opening.width*zoom/2} fill="#111216" stroke={opening.kind==='door'?'#c9a66b':'#86aebc'} stroke-width="3"/>
              <text x={center.x+8} y={center.y-8} fill={opening.kind==='door'?'#c9a66b':'#86aebc'} font-size="10">{opening.kind==='door'?'D':'W'}</text>
            {/if}
          {/each}
          {#if ghostStart && ghostEnd}
            <line x1={ghostStart.x} y1={ghostStart.y} x2={ghostEnd.x} y2={ghostEnd.y} stroke="#c9a66b" stroke-width="10" stroke-opacity=".45" stroke-dasharray="7 5"/>
            <circle cx={ghostStart.x} cy={ghostStart.y} r="5" fill="#e4bd7d"/><circle cx={ghostEnd.x} cy={ghostEnd.y} r="5" fill="#e4bd7d"/>
            <text x={ghostEnd.x+12} y={ghostEnd.y-12} fill="#e4bd7d" font-size="13">{distance(firstPoint!, cursor!).toFixed(2)} m</text>
          {/if}
          <g transform="translate(32 665)"><rect width="132" height="27" rx="4" fill="#1c1d23" stroke="#353640"/><text x="12" y="17" fill="#9b9ca5" font-size="10">1 m <tspan fill="#62646d">━━━</tspan></text></g>
        </svg>
        <div class="coordinates"><span>ORIGIN <b>0.000, 0.000</b></span><span>SNAP <b>{snap ? '250 mm' : 'OFF'}</b></span><span>ZOOM <b>{Math.round(zoom)}%</b></span></div>
      </section>
      <div class="statusbar"><span class="status-light"></span><span>{status}</span><span class="status-right">WALLS <b>{walls.length}</b> <span class="sep">|</span> FURNITURE <b>{furniture.length}</b> <span class="sep">|</span> SELECTED <b>{selectedId ? '1' : '0'}</b></span></div>
      <section class="bottom-panel">
        <div class="properties-head"><span>PROPERTIES <i>/</i> {selectedId ? (furniture.some(item=>item.id===selectedId)?'FURNITURE':'WALL') : 'PROJECT'}</span>{#if selectedId}<button class="delete" onclick={deleteSelected}>Delete element ×</button>{/if}</div>
        {#if selectedId && grids.find(axis=>axis.id===selectedId)}
          {@const selectedGrid=grids.find(axis=>axis.id===selectedId)!}
          <div class="properties-grid"><div><small>Grid axis</small><b>{selectedGrid.name}</b></div><div><small>Length</small><b>{distance(selectedGrid.start,selectedGrid.end).toFixed(2)} m</b></div><div><small>Bubble</small><b>{selectedGrid.bubble??selectedGrid.name}</b></div><div><small>Axis ID</small><b class="id">{selectedGrid.id.slice(0,8).toUpperCase()}</b></div></div><label class="grid-edit-label">Axis name<input value={selectedGrid.name} onchange={(event)=>updateGridName(selectedGrid.id,event.currentTarget.value)}/></label>
        {:else if selectedId && furniture.find(item=>item.id===selectedId)}
          {@const item=furniture.find(f=>f.id===selectedId)!}
          <div class="furniture-params"><label>Width m<input type="number" min=".02" step=".01" value={item.width} onchange={(e)=>updateSelectedFurniture('width',Number(e.currentTarget.value))}/></label><label>Depth m<input type="number" min=".02" step=".01" value={item.depth} onchange={(e)=>updateSelectedFurniture('depth',Number(e.currentTarget.value))}/></label><label>Height m<input type="number" min=".02" step=".01" value={item.height} onchange={(e)=>updateSelectedFurniture('height',Number(e.currentTarget.value))}/></label><label>Seat height<input type="number" min="0" step=".01" value={item.parameters?.seatHeight??.45} onchange={(e)=>updateSelectedFurniture('seatHeight',Number(e.currentTarget.value))}/></label><label>Back height<input type="number" min="0" step=".01" value={item.parameters?.backHeight??item.height*.8} onchange={(e)=>updateSelectedFurniture('backHeight',Number(e.currentTarget.value))}/></label><label>Arm height<input type="number" min="0" step=".01" value={item.parameters?.armHeight??.6} onchange={(e)=>updateSelectedFurniture('armHeight',Number(e.currentTarget.value))}/></label><label>Top thickness<input type="number" min="0" step=".005" value={item.parameters?.topThickness??.05} onchange={(e)=>updateSelectedFurniture('topThickness',Number(e.currentTarget.value))}/></label><label>Leg height<input type="number" min="0" step=".01" value={item.parameters?.legHeight??item.height*.8} onchange={(e)=>updateSelectedFurniture('legHeight',Number(e.currentTarget.value))}/></label><label>Panel thickness<input type="number" min="0" step=".005" value={item.parameters?.panelThickness??.02} onchange={(e)=>updateSelectedFurniture('panelThickness',Number(e.currentTarget.value))}/></label><label>Door count<input type="number" min="0" max="12" step="1" value={item.parameters?.doorCount??0} onchange={(e)=>updateSelectedFurniture('doorCount',Number(e.currentTarget.value))}/></label><label>Drawer count<input type="number" min="0" max="12" step="1" value={item.parameters?.drawerCount??0} onchange={(e)=>updateSelectedFurniture('drawerCount',Number(e.currentTarget.value))}/></label><label>Shelf count<input type="number" min="0" max="20" step="1" value={item.parameters?.shelfCount??0} onchange={(e)=>updateSelectedFurniture('shelfCount',Number(e.currentTarget.value))}/></label><label>Rotation<b>{Math.round(item.rotation*180/Math.PI)}° · Q/E</b></label></div>
          {#if ['wardrobe','kitchen-base','kitchen-wall','kitchen-island','vanity','tv-console','bookshelf','nightstand'].includes(item.kind)}
            <button class="schedule-export" onclick={()=>exportCabinetCutList(item)}>Export cabinet cut list + hardware CSV ↗</button>
          {/if}
        {:else if selectedId && rooms.find(room => room.id === selectedId)}
          {@const selectedRoom = rooms.find(room => room.id === selectedId)!}
          <div class="properties-grid"><div><small>Room</small><b>{selectedRoom.name}</b></div><div><small>Area</small><b>{selectedRoom.area.toFixed(2)} m²</b></div><div><small>Perimeter</small><b>{selectedRoom.perimeter.toFixed(2)} m</b></div><div><small>Room ID</small><b class="id">{selectedRoom.id.slice(0,8).toUpperCase()}</b></div></div>
          <div class="room-rcp circulation-controls"><label>Route start X · m<input type="number" step=".05" bind:value={circulationStartX}/></label><label>Route start Y · m<input type="number" step=".05" bind:value={circulationStartY}/></label><label>Route end X · m<input type="number" step=".05" bind:value={circulationEndX}/></label><label>Route end Y · m<input type="number" step=".05" bind:value={circulationEndY}/></label><button class="schedule-export" onclick={()=>runSelectedRoomCirculation(selectedRoom)}>Find clear-width route ↗</button><label>Destination room<select bind:value={circulationDestinationRoomId}><option value="">Select destination</option>{#each rooms.filter(room=>room.levelId===selectedRoom.levelId&&room.id!==selectedRoom.id) as room}<option value={room.id}>{room.name}</option>{/each}</select></label><button class="schedule-export" onclick={()=>runBuildingCirculation(selectedRoom)}>Route across connected rooms ↗</button>{#if circulationRoute&&circulationRouteRoomId===selectedRoom.id}<small>Route: {circulationRoute.status} · {circulationRoute.length.toFixed(2)} m · {circulationRoute.points.length} waypoints · {circulationRoute.visitedCells} cells</small><button class="schedule-export" onclick={()=>exportSelectedRoomCirculation(selectedRoom)} disabled={circulationRoute.status!=='routed'}>Export route CSV ↗</button>{/if}</div>
          <div class="room-rcp"><label>Target illuminance · lux<input type="number" min="50" max="2000" step="25" bind:value={rcpTargetLux}/></label><label>Fixture output · lumens<input type="number" min="100" step="100" bind:value={rcpFixtureLumens}/></label><button class="schedule-export" onclick={()=>exportRoomCeilingLayout(selectedRoom)}>Generate reflected-ceiling layout CSV ↗</button><button class="schedule-export" onclick={()=>applyRoomCeilingLayout(selectedRoom)}>＋ Apply layout to BIM model</button><button class="schedule-export" onclick={()=>checkSelectedRoomTurningSpace(selectedRoom)}>Check turning circle at room centre</button>{#if turningSpaceResult}<small>{turningSpaceResult}</small>{/if}<small>Preliminary lumen-method layout only. Confirm photometry, spacing, emergency lighting and reflected-ceiling coordination.</small></div>
          <button class="schedule-export" onclick={()=>createSlabFromRoom(selectedRoom.id)}>＋ Create floor slab from room</button><div class="room-finish-assignment"><label>Floor finish<select value={selectedRoom.floorFinishId??''} onchange={(event)=>assignRoomFinish(selectedRoom.id,'floor',event.currentTarget.value)}><option value="">Unassigned</option>{#each finishes.filter(f=>f.category==='floor') as finish}<option value={finish.id}>{finish.name}</option>{/each}</select></label><label>Ceiling finish<select value={selectedRoom.ceilingFinishId??''} onchange={(event)=>assignRoomFinish(selectedRoom.id,'ceiling',event.currentTarget.value)}><option value="">Unassigned</option>{#each finishes.filter(f=>f.category==='ceiling') as finish}<option value={finish.id}>{finish.name}</option>{/each}</select></label></div>
        {:else if selectedId && walls.find(w => w.id === selectedId)}
          {@const selected = walls.find(w => w.id === selectedId)!}
          <div class="properties-grid"><div><small>Length</small><b>{wallLength.toFixed(3)} m</b></div><div><small>Thickness</small><b>{(selected.thickness*1000).toFixed(0)} mm</b></div><div><small>Height</small><b>{selected.height.toFixed(2)} m</b></div><div><small>Element ID</small><b class="id">{selected.id.slice(0,8).toUpperCase()}</b></div></div>
          <div class="assembly-assignment"><label>Construction assembly<select value={selected.assemblyId??''} onchange={(event)=>assignWallAssembly(event.currentTarget.value)}><option value="">No assembly · manual thickness</option>{#each wallAssemblies as assembly}<option value={assembly.id}>{assembly.name} · {assembly.layers.reduce((sum,l)=>sum+l.thickness,0).toFixed(3)} m</option>{/each}</select></label>{#if selected.assemblyId && wallAssemblies.find(a=>a.id===selected.assemblyId)}<small>Layer total: {wallAssemblies.find(a=>a.id===selected.assemblyId)!.layers.reduce((sum,l)=>sum+l.thickness,0).toFixed(3)} m</small>{/if}</div>
          <button class="schedule-export" onclick={exportSelectedWallElevation}>Export wall elevation SVG ↗</button><div class="finish-assignment"><label>Wall finish <select value={selected.finishId ?? ''} onchange={(event)=>assignWallFinish(event.currentTarget.value)}><option value="">Unassigned</option>{#each finishes.filter(f=>f.category==='wall') as finish}<option value={finish.id}>{finish.name}</option>{/each}</select></label><button onclick={createDefaultWallFinish}>＋ Add starter finish</button></div>
        {:else}
          <div class="empty-properties">Select a model element to inspect its dimensions and properties. Draw walls with the Wall tool to begin your plan.</div>
        {/if}
      </section>
    </main>
    <aside class="right">
      <div class="panel-title">PROJECT <span>⌘</span></div>
      <div class="project-card"><div class="project-icon">⌂</div><b>{project.name || 'Untitled project'}</b><small>Interior architecture</small><div class="project-divider"></div><div class="project-stat"><span>Model elements</span><b>{walls.length + openings.length + furniture.length}</b></div><div class="project-stat"><span>Levels</span><b>{project.levels.length}</b></div><div class="project-stat"><span>Room area</span><b>{rooms.reduce((sum, room) => sum + room.area, 0).toFixed(2)} m²</b></div></div>
      <div class="panel-title right-title">MODEL TREE <span>⌄</span></div>
      <div class="tree-row"><span>⌄</span><span class="tree-icon">▤</span><b>Ground Floor</b></div>
      <div class="tree-children"><div class="tree-row"><span>⌄</span><span class="tree-icon">╱</span><b>Walls</b><small>{walls.length}</small></div>
      {#each walls as wall, i}<button class:selected-tree={selectedId===wall.id} class="tree-item" onclick={() => {selectedId=wall.id;tool='select';}}><span>—</span>Wall {String(i+1).padStart(2,'0')}<small>{distance(wall.start,wall.end).toFixed(2)} m</small></button>{/each}
      <div class="tree-row"><span>›</span><span class="tree-icon">▱</span><span>Openings</span><small>{openings.length}</small></div>
      <div class="tree-row"><span>⌄</span><span class="tree-icon">▧</span><b>Furniture</b><small>{furniture.length}</small></div>
      {#each furniture as item, i (item.id)}<div class="tree-item"><span>—</span>{FURNITURE_CATALOG[item.kind].name}<small>{item.width.toFixed(1)}×{item.depth.toFixed(1)}</small></div>{/each}<div class="tree-row"><span>⌄</span><span class="tree-icon">▦</span><b>Rooms</b><small>{rooms.length}</small></div>
      {#each rooms as room (room.id)}<button class:selected-tree={selectedId===room.id} class="tree-item room-item" onclick={()=>{selectedId=room.id;tool='select';status=room.name+' selected · assign finishes';}}><span>⌁</span>{room.name}<small>{room.area.toFixed(2)} m²</small></button>{/each}</div>
      <div class="panel-title right-title">WALL ASSEMBLIES <span>{wallAssemblies.length}</span></div>
      <div class="assembly-library">
        <div class="assembly-create"><input placeholder="Assembly name · e.g. 150 mm partition" bind:value={assemblyNameDraft}/><button onclick={addWallAssembly}>＋ Create</button></div>
        {#if wallAssemblies.length===0}<small>Create reusable layered wall build-ups and assign them from wall properties.</small>{/if}
        {#each wallAssemblies as assembly (assembly.id)}
          <div class="assembly-card"><div class="assembly-card-head"><b>{assembly.name}</b><small>{assembly.layers.reduce((sum,l)=>sum+Math.max(0,l.thickness),0).toFixed(3)} m total</small></div>
            {#each assembly.layers as layer (layer.id)}
              <div class="assembly-layer"><span><input aria-label="Layer name" value={layer.name} onchange={(event)=>updateAssemblyLayer(assembly.id,layer.id,'name',event.currentTarget.value)}/><input aria-label="Layer material" value={layer.material} onchange={(event)=>updateAssemblyLayer(assembly.id,layer.id,'material',event.currentTarget.value)}/></span><input aria-label="Layer thickness metres" type="number" min=".001" step=".001" value={layer.thickness} onchange={(event)=>updateAssemblyLayer(assembly.id,layer.id,'thickness',Number(event.currentTarget.value))}/><button aria-label="Move layer up" onclick={()=>moveAssemblyLayer(assembly.id,layer.id,-1)}>↑</button><button aria-label="Move layer down" onclick={()=>moveAssemblyLayer(assembly.id,layer.id,1)}>↓</button><button aria-label="Remove layer" onclick={()=>removeAssemblyLayer(assembly.id,layer.id)}>×</button></div>
            {/each}
            <div class="layer-draft"><input aria-label="Layer name" placeholder="Layer name" bind:value={layerNameDraft}/><input aria-label="Material" placeholder="Material" bind:value={layerMaterialDraft}/><input aria-label="Thickness in metres" type="number" min="0.001" step="0.001" bind:value={layerThicknessDraft}/><select aria-label="Layer function" bind:value={layerFunctionDraft}><option value="structure">Structure</option><option value="substrate">Substrate</option><option value="insulation">Insulation</option><option value="membrane">Membrane</option><option value="finish">Finish</option><option value="other">Other</option></select><button onclick={()=>addAssemblyLayer(assembly.id)}>＋ Layer</button></div>
          </div>
        {/each}
      </div>
      <div class="panel-title right-title">SLAB QUANTITIES <span>{slabSchedule.length}</span></div><div class="finish-list">{#if slabSchedule.length===0}<small>Create a floor slab from a detected room boundary to calculate area and volume.</small>{:else}{#each slabSchedule as row (row.slab.id)}<div class="finish-row"><b>{row.slab.name}</b><small>{row.area.toFixed(2)} m² area · {(row.slab.thickness*1000).toFixed(0)} mm thick</small><small>{row.volume.toFixed(3)} m³ volume</small></div>{/each}<button class="schedule-export" onclick={exportSlabSchedule}>Export slab schedule CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">DRAWING SHEETS <span>{project.sheets?.length??0}</span></div><div class="finish-list"><div class="assembly-create"><input aria-label="Sheet name" placeholder="Sheet title" bind:value={sheetDraftName}/><button onclick={createPlanSheet}>＋ A3</button></div>{#if !project.sheets?.length}<small>Create an A3 plan sheet with a title block and a fitted scale.</small>{:else}{#each project.sheets as sheet (sheet.id)}<div class="finish-row"><b>{sheet.number} · {sheet.name}</b><small>{sheet.paper} · requested {sheet.scale}</small><button class="schedule-export" onclick={()=>exportPlanSheet(sheet.id)}>Export sheet SVG ↗</button></div>{/each}{/if}</div>
      <div class="panel-title right-title">ROOM SCHEDULE <span>{roomSchedule.length}</span></div><div class="finish-list">{#if roomSchedule.length===0}<small>Detect enclosed rooms to produce a room schedule.</small>{:else}{#each roomSchedule as row (row.roomId)}<div class="finish-row"><b>{row.name} · {row.level}</b><small>{row.area.toFixed(2)} m² area · {row.perimeter.toFixed(2)} m perimeter</small><small>Floor: {row.floorFinish} · Ceiling: {row.ceilingFinish}</small></div>{/each}<button class="schedule-export" onclick={exportRoomSchedule}>Export room schedule CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">WALL SCHEDULE <span>{wallSchedule.length}</span></div><div class="finish-list">{#if wallSchedule.length===0}<small>Draw walls to create a wall schedule.</small>{:else}{#each wallSchedule as row (row.wallId)}<div class="finish-row"><b>{row.level} · {row.assembly}</b><small>{row.length.toFixed(2)} m long · {row.height.toFixed(2)} m high · {(row.thickness*1000).toFixed(0)} mm</small><small>Gross {row.grossArea.toFixed(2)} m² · openings {row.openingArea.toFixed(2)} m² · net {row.netArea.toFixed(2)} m²</small><small>Finish: {row.finish}</small></div>{/each}<button class="schedule-export" onclick={exportWallSchedule}>Export wall schedule CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">ASSEMBLY TAKEOFF <span>{assemblyTakeoff.length}</span></div><div class="finish-list">{#if assemblyTakeoff.length===0}<small>Assign a layered wall assembly to generate net material area and layer volume quantities.</small>{:else}{#each assemblyTakeoff as row (row.assemblyId+'-'+row.layerId)}<div class="finish-row"><b>{row.assemblyName} · {row.layerName}</b><small>{row.material} · {(row.thickness*1000).toFixed(0)} mm</small><small>Net {row.netArea.toFixed(2)} m² · order {row.orderArea.toFixed(2)} m²</small><small>Volume {row.volume.toFixed(3)} m³ · {row.wastePercent}% waste</small></div>{/each}<button class="schedule-export" onclick={exportAssemblyTakeoff}>Export layered takeoff CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">MODEL CHECK <span>{modelIssues.length}</span></div>
      <div class="validation-panel">
        <div class="validation-summary"><span class:has-errors={modelErrorCount>0} class:clean={modelErrorCount===0}>{modelErrorCount} errors</span><span>{modelWarningCount} warnings</span><button onclick={()=>status=modelIssues.length?'Model checks refreshed':'Model integrity check passed'}>Refresh</button></div>
        {#if modelIssues.length===0}<div class="validation-clean">✓ No model integrity issues detected</div>{:else}
          {#each modelIssues.slice(0,30) as issue, i (issue.code+'-'+(issue.elementId??'')+'-'+i)}
            <button class="validation-issue" onclick={()=>inspectIssue(issue.elementId)}><span class:error-dot={issue.severity==='error'} class:warning-dot={issue.severity==='warning'}></span><span><b>{issue.code.replaceAll('_',' ')}</b><small>{issue.message}</small></span>{#if issue.elementId}<small class="issue-id">{issue.elementId.slice(0,7)}</small>{/if}</button>
          {/each}
          {#if modelIssues.length>30}<small class="issue-overflow">Showing 30 of {modelIssues.length} findings</small>{/if}
        {/if}
      </div>
      <div class="panel-title right-title">ACCESSIBILITY SCREENING <span>{accessibilityIssues.length}</span></div>
      <div class="accessibility-panel">
        <div class="accessibility-grid">
          <label>Door clear width m<input type="number" min=".1" step=".01" value={accessibilityRules.minimumDoorClearWidth} onchange={(e)=>updateAccessibilityRule('minimumDoorClearWidth',Number(e.currentTarget.value))}/></label>
          <label>Route clear width m<input type="number" min=".1" step=".01" value={accessibilityRules.minimumRouteClearWidth} onchange={(e)=>updateAccessibilityRule('minimumRouteClearWidth',Number(e.currentTarget.value))}/></label>
          <label>Minimum stair tread m<input type="number" min=".1" step=".01" value={accessibilityRules.minimumTreadDepth} onchange={(e)=>updateAccessibilityRule('minimumTreadDepth',Number(e.currentTarget.value))}/></label>
          <label>Maximum riser m<input type="number" min=".1" step=".005" value={accessibilityRules.maximumRiserHeight} onchange={(e)=>updateAccessibilityRule('maximumRiserHeight',Number(e.currentTarget.value))}/></label>
          <label>Maximum ramp slope rise/run<input type="number" min=".001" max="1" step=".001" value={accessibilityRules.maximumRampSlope} onchange={(e)=>updateAccessibilityRule('maximumRampSlope',Number(e.currentTarget.value))}/></label>
          <label>Ramp rise between landings m<input type="number" min=".1" step=".05" value={accessibilityRules.maximumRampRiseBetweenLandings} onchange={(e)=>updateAccessibilityRule('maximumRampRiseBetweenLandings',Number(e.currentTarget.value))}/></label>
          <label>Turning circle diameter m<input type="number" min=".5" step=".05" value={accessibilityRules.turningCircleDiameter} onchange={(e)=>updateAccessibilityRule('turningCircleDiameter',Number(e.currentTarget.value))}/></label>
        </div>
        <small>These are editable screening criteria, not automatic code certification. Configure the applicable authority, occupancy and project requirements.</small>
        {#if accessibilityIssues.length}<div class="accessibility-issue-list">{#each accessibilityIssues as issue (issue.code+'-'+(issue.elementId??''))}<div><b>{issue.code.replaceAll('_',' ')}</b><small>{issue.message}</small></div>{/each}</div>{:else}<div class="validation-clean">✓ No configured door, stair or ramp threshold findings</div>{/if}
      </div>
      <div class="panel-title right-title">MODEL CHANGE HISTORY <span>{auditLog.length}</span></div><div class="finish-list">{#if auditLog.length===0}<small>Approved AI and manual model batches will be logged in this browser.</small>{:else}{#each auditLog.slice(0,8) as entry (entry.id)}<div class="finish-row"><b>{entry.source==='ai-proposal'?'AI proposal':'Manual batch'} · {entry.commandCount} commands</b><small>{entry.summary}</small><small>{new Date(entry.createdAt).toLocaleString()} · {entry.changedElementIds.length} changed element(s)</small></div>{/each}<button class="schedule-export" onclick={exportAuditHistory}>Export complete change history CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">ROOM FINISH TAKEOFF <span>{floorTakeoff.length+ceilingTakeoff.length}</span></div><div class="finish-list">
        {#if floorTakeoff.length+ceilingTakeoff.length===0}<small>Assign floor or ceiling finishes in room properties to generate procurement quantities.</small>{:else}
          {#each [...floorTakeoff.map(row=>({...row,surface:'Floor'})),...ceilingTakeoff.map(row=>({...row,surface:'Ceiling'}))] as row}
            <div class="finish-row"><b>{row.surface} · {row.finish.name}</b><small>{row.elementCount} rooms · {row.netArea.toFixed(2)} m² net</small><small>Order: {row.orderQuantity.toFixed(2)} {row.unit} · {row.finish.wastePercent??0}% waste</small>{#if row.estimatedCost!==null}<small>Estimate: ₹{row.estimatedCost.toLocaleString('en-IN',{maximumFractionDigits:2})}</small>{/if}</div>
          {/each}<button class="schedule-export" onclick={exportRoomFinishSchedule}>Export room finishes CSV ↗</button>{/if}</div>
      <div class="panel-title right-title">MATERIAL TAKEOFF <span>{finishTakeoff.length}</span></div><div class="finish-list">{#if finishTakeoff.length===0}<small>Assign wall finishes to calculate net area, waste allowance and estimated procurement cost.</small>{:else}{#each finishTakeoff as row}<div class="finish-row"><b>{row.finish.name}</b><small>{row.elementCount} walls · {row.netArea.toFixed(2)} m² net</small><small>Order: {row.orderQuantity.toFixed(row.unit==='m²'?2:0)} {row.unit} · {row.finish.wastePercent??0}% waste</small>{#if row.estimatedCost!==null}<small>Estimate: ₹{row.estimatedCost.toLocaleString('en-IN',{maximumFractionDigits:2})}</small>{/if}</div>{/each}<button class="schedule-export" onclick={exportFinishSchedule}>Export finish schedule CSV ↗</button>{/if}</div><div class="panel-title right-title">MATERIAL LIBRARY <span>{finishes.length}</span></div><div class="finish-editor"><input placeholder="Material / finish name" bind:value={finishDraftName}/><div class="finish-editor-row"><select bind:value={finishDraftCategory}><option value="wall">Wall</option><option value="floor">Floor</option><option value="ceiling">Ceiling</option><option value="furniture">Furniture</option><option value="other">Other</option></select><input type="color" aria-label="Material color" bind:value={finishDraftColor}/></div><div class="finish-editor-row"><select bind:value={finishDraftUnit}><option value="m²">m²</option><option value="m">Linear m</option><option value="piece">Piece</option></select><input type="number" min="0" step=".5" aria-label="Waste percent" bind:value={finishDraftWaste} placeholder="Waste %"/></div><div class="finish-editor-row"><input type="number" min=".001" step=".1" aria-label="Coverage per unit" bind:value={finishDraftCoverage} placeholder="Coverage"/><input type="number" min="0" step="10" aria-label="Unit cost in INR" bind:value={finishDraftCost} placeholder="₹ per unit"/></div><button onclick={addFinishFromLibrary}>＋ Add material</button>{#each finishes as finish}<div class="library-finish"><span style={`background:${finish.colorHex}`}></span><div><b>{finish.name}</b><small>{finish.category} · {finish.unitCost?'₹'+finish.unitCost+'/'+finish.unit:'cost not set'}</small></div><button aria-label={`Delete ${finish.name}`} onclick={()=>deleteFinish(finish.id)}>×</button></div>{/each}</div>
      <div class="right-footer"><button onclick={newProject}>＋ New project</button><button onclick={triggerProjectImport}>⇧ Import JSON</button><button onclick={exportProject}>⇩ Export JSON</button></div>
    </aside>
  </div>
</div>

<style>
  .app{height:100vh;min-height:700px;background:#121318;color:#e7e6e2;font:12px 'DM Sans',sans-serif;display:flex;flex-direction:column;overflow:hidden}
  .bar{height:66px;flex-shrink:0;border-bottom:1px solid #2c2d34;display:flex;align-items:center;padding:0 22px;gap:36px;background:#17181e}
  .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#eee;min-width:190px}.logo{font:800 27px Manrope;letter-spacing:-3px}.logo span{color:#c9a66b}.brand b{display:block;font-size:10px;letter-spacing:1.6px}.brand small{display:block;font-size:8px;letter-spacing:2px;color:#777984;margin-top:3px}
  .project-name{display:flex;align-items:center;gap:9px;border-left:1px solid #34353c;padding-left:28px;flex:1}.project-name input{background:none;border:0;color:#d9d8d4;font-size:12px;width:180px;outline:none}.project-name small{color:#686a75;font-size:8px;letter-spacing:1.4px}.green{width:6px;height:6px;background:#90b393;border-radius:50%}
  .head-actions{display:flex;gap:10px}.head-actions button,.gold{border:1px solid #3a3b43;background:#202127;color:#b8b9c0;padding:9px 12px;border-radius:5px;font-size:10px}.head-actions button:disabled{opacity:.35}.head-actions .gold{background:#c9a66b;color:#1c1710;border-color:#c9a66b;font-weight:700}
  .layout{display:grid;grid-template-columns:218px minmax(0,1fr) 240px;flex:1;min-height:0}.left,.right{background:#17181e;padding:18px 13px;border-right:1px solid #2c2d34;position:relative;min-width:0}.right{border-right:0;border-left:1px solid #2c2d34}.panel-title{display:flex;justify-content:space-between;color:#777984;font-size:9px;letter-spacing:1.5px;padding:2px 8px 15px}.panel-title span{color:#555761}
  .tool{width:100%;display:flex;align-items:center;gap:10px;padding:10px 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:#9b9ca5;text-align:left;margin-bottom:3px}.tool.active{background:#292720;border-color:#51432f;color:#e1c18a}.tool-icon{font-size:18px;width:22px;text-align:center}.tool b{display:block;font-size:11px;font-weight:600}.tool small{display:block;font-size:9px;color:#72747f;margin-top:4px}.tool kbd{margin-left:auto;color:#6b6d77;font-size:9px;border:1px solid #373841;border-radius:3px;padding:3px 5px}.tool.disabled{opacity:.4;cursor:not-allowed}.level-manager{display:grid;gap:5px;padding:7px 5px 12px;border-bottom:1px solid #30313a;margin-bottom:8px}.level-manager label{display:grid;gap:4px;color:#aeb0b8;font-size:9px}.level-manager select,.level-manager input{min-width:0;width:100%;background:#202127;color:#d5d5d0;border:1px solid #3a3b43;padding:6px;border-radius:3px;font-size:9px}.level-manager button{background:#29251f;color:#d6b77f;border:1px solid #5b4a32;padding:6px;border-radius:3px;font-size:9px}
  .furniture-pick{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:0 5px 8px}.furniture-pick button{border:1px solid #34353d;background:#1d1e24;color:#858791;border-radius:3px;padding:6px 4px;font-size:8px}.furniture-pick button.chosen{color:#b9d5cb;background:#26332f;border-color:#54776a}.opening-pick{display:flex;gap:4px;padding:0 5px 8px}.opening-pick button{flex:1;border:1px solid #34353d;background:#1d1e24;color:#777984;border-radius:3px;padding:5px;font-size:9px}.opening-pick button.chosen{color:#e1c18a;background:#342d22;border-color:#665139}.settings-title{margin-top:25px;border-top:1px solid #2b2c33;padding-top:18px}.setting{display:flex;justify-content:space-between;align-items:center;padding:7px 8px;color:#b6b7bd;font-size:10px}.setting small{display:block;color:#6e707a;font-size:9px;margin-top:4px}.setting input{accent-color:#c9a66b}.tiny{background:none;border:0;color:#c9a66b}.level{display:flex;align-items:center;gap:9px;padding:10px 8px;background:#25262c;border-radius:5px}.level-icon{color:#c9a66b;font-size:16px}.level b{display:block;font-size:10px}.level small{display:block;color:#777984;font-size:9px;margin-top:3px}.active-dot{margin-left:auto;width:5px;height:5px;background:#94b596;border-radius:50%}.side-bottom{position:absolute;bottom:18px;left:20px;right:20px;border-top:1px solid #30313a;padding-top:15px}.tiny-label{font-size:8px;color:#62646e;letter-spacing:1.5px}.model-status{margin:10px 0;color:#aeb0b8;font-size:10px}.model-status span,.status-light{display:inline-block;width:5px;height:5px;background:#8eb391;border-radius:50%;margin-right:7px}.side-bottom>small{font-size:9px;line-height:1.5;color:#666873}
  .main{min-width:0;display:flex;flex-direction:column;background:#121318}.toolbar{height:48px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2b2c33;padding:0 17px}.view-label{display:flex;align-items:center;gap:9px;font-size:9px;letter-spacing:1px}.view-icon{color:#c9a66b;font-size:16px}.view-label small{color:#71737d}.slash{color:#4b4d56}.toolbar-right{display:flex;align-items:center;gap:5px}.unit{display:flex;align-items:center;gap:6px;font-size:8px;color:#8d8f98;margin-right:10px}.unit select{background:#202127;border:1px solid #3b3c44;color:#c9a66b;padding:4px;border-radius:3px;font-size:9px}.square{height:26px;width:28px;border:1px solid #34353d;border-radius:4px;background:#1d1e24;color:#b4b5bc;font-size:13px}
  .drawing{position:relative;flex:1;min-height:250px;margin:12px;border:1px solid #2c2d35;border-radius:6px;overflow:hidden;background:#14151a}.drawing-corner{position:absolute;top:12px;left:14px;z-index:1;color:#777984;font-size:8px;letter-spacing:1.3px;pointer-events:none}.drawing-corner span{color:#c9a66b;margin:0 5px}.canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}.canvas.grid-on{background:#15161b}.canvas.invisible{visibility:hidden}.mode-switch{display:flex;gap:3px;margin-left:auto;margin-right:12px}.mode-switch button{border:1px solid #34353d;background:#1d1e24;color:#777984;padding:5px 9px;border-radius:3px;font-size:9px}.mode-switch button.chosen{background:#342d22;color:#e1c18a;border-color:#665139}.coordinates{position:absolute;bottom:10px;left:12px;right:12px;display:flex;gap:16px;font-size:8px;letter-spacing:.7px;color:#666873;pointer-events:none}.coordinates b{color:#a4a5ad;font-weight:500}
  .statusbar{height:28px;border-top:1px solid #292a31;border-bottom:1px solid #292a31;display:flex;align-items:center;padding:0 14px;gap:6px;color:#8e9099;font-size:9px}.status-right{margin-left:auto;color:#666873;font-size:8px;letter-spacing:1px}.status-right b{color:#b6b7bd}.sep{margin:0 8px;color:#42444d}
  .bottom-panel{height:145px;flex-shrink:0;padding:12px 16px}.properties-head{display:flex;justify-content:space-between;color:#777984;font-size:9px;letter-spacing:1.2px}.properties-head i{font-style:normal;color:#c9a66b;margin:0 6px}.delete{border:0;background:none;color:#cf8e7e;font-size:9px}.properties-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:20px}.furniture-params{display:grid;grid-template-columns:repeat(6,minmax(70px,1fr));gap:6px;margin-top:9px;max-height:98px;overflow:auto}.furniture-params label{display:flex;flex-direction:column;gap:3px;color:#777984;font-size:8px}.furniture-params input{min-width:0;width:100%;background:#202127;border:1px solid #41424a;color:#ddd;padding:4px;border-radius:3px;font-size:10px}.furniture-params b{font-size:9px;color:#c9a66b;padding:4px 0}.properties-grid small{display:block;color:#747680;font-size:9px;margin-bottom:7px}.properties-grid b{font-size:12px;font-weight:500}.properties-grid .id{font-size:10px;color:#c9a66b}.empty-properties{color:#696b75;font-size:10px;margin-top:18px}
  .ai-tools{padding:10px;border-top:1px solid #30313a;border-bottom:1px solid #30313a}.ai-tools label{display:flex;flex-direction:column;gap:5px;color:#858791;font-size:9px}.ai-tools select{background:#202127;color:#d5d5d0;border:1px solid #41424a;border-radius:4px;padding:7px;font-size:10px}.ai-tools button{width:100%;margin:8px 0 4px;background:#2e2920;border:1px solid #6b5534;color:#e3c18a;border-radius:4px;padding:8px;font-size:10px}.ai-tools button:disabled{opacity:.5}.ai-tools small{display:block;color:#777984;font-size:8px;line-height:1.5}
  .room-rcp,.accessibility-panel{padding:8px 7px;color:#9b9ca5}.room-rcp label,.accessibility-grid label{display:flex;flex-direction:column;gap:4px;color:#9b9ca5;font-size:9px}.room-rcp input,.accessibility-grid input{width:100%;min-width:0;background:#202127;border:1px solid #41424a;color:#d5d5d0;padding:5px;border-radius:3px;font-size:9px}.room-rcp{display:grid;grid-template-columns:1fr 1fr;gap:7px}.room-rcp small,.accessibility-panel>small{grid-column:1/-1;color:#777984;font-size:8px;line-height:1.5}.room-rcp .schedule-export{margin:2px 0}.accessibility-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.accessibility-issue-list{max-height:140px;overflow:auto;margin-top:8px}.accessibility-issue-list>div{padding:6px 0;border-bottom:1px solid #30313a}.accessibility-issue-list b{display:block;color:#d4b47c;font-size:9px}.accessibility-issue-list small{display:block;color:#888b94;font-size:8px;line-height:1.45;margin-top:3px}
  .mep-tool{padding:7px 10px 9px;border-bottom:1px solid #2f3038;display:grid;gap:5px}.mep-tool label{display:flex;flex-direction:column;gap:4px;color:#838590;font-size:9px}.mep-tool select{background:#202127;color:#d5d5d0;border:1px solid #41424a;border-radius:4px;padding:6px;font-size:9px}.mep-tool .tool{margin:0 -10px;width:calc(100% + 20px)}
    .roof-tool{padding:5px 10px 9px;border-bottom:1px solid #2f3038}.roof-tool label{display:flex;flex-direction:column;gap:5px;color:#838590;font-size:9px}.roof-tool select{background:#202127;color:#d5d5d0;border:1px solid #41424a;border-radius:4px;padding:7px;font-size:10px}.roof-tool .tool{margin:4px -10px 0;width:calc(100% + 20px)}
  .finish-assignment{display:flex;align-items:center;gap:12px;margin-top:13px;color:#aeb0b8;font-size:10px}.finish-assignment label{display:flex;align-items:center;gap:8px}.finish-assignment select{background:#202127;color:#d7d7d3;border:1px solid #41424a;padding:6px;border-radius:4px;max-width:220px}.finish-assignment button{background:#28251f;border:1px solid #5b4a32;color:#d6b77f;border-radius:4px;padding:6px 9px;font-size:9px}.finish-list{padding:0 7px;max-height:160px;overflow:auto}.schedule-export,.finish-editor>button{width:100%;margin:7px 0;border:1px solid #5b4a32;background:#29251f;color:#d6b77f;border-radius:4px;padding:7px;font-size:9px}.finish-editor{padding:0 6px;max-height:210px;overflow:auto}.finish-editor input,.finish-editor select{min-width:0;width:100%;background:#202127;border:1px solid #41424a;color:#d5d5d0;padding:5px;border-radius:3px;font-size:9px}.finish-editor>input{margin-bottom:5px}.finish-editor-row{display:flex;gap:5px;margin-bottom:5px}.finish-editor input[type=color]{width:36px;padding:2px}.library-finish{display:flex;align-items:center;gap:7px;padding:6px 0;border-bottom:1px solid #30313a}.library-finish>span{width:14px;height:14px;border:1px solid #5b5c64;border-radius:3px}.library-finish div{min-width:0}.library-finish b{display:block;font-size:9px;color:#bfc0c6}.library-finish small{display:block;font-size:8px;color:#777984;margin-top:3px}.library-finish button{margin-left:auto;background:none;border:0;color:#cf8e7e}.finish-list>small{color:#777984;font-size:9px;line-height:1.5}.finish-row{border-bottom:1px solid #30313a;padding:8px 0}.finish-row b{display:block;color:#c9c9c5;font-size:10px;font-weight:500}.finish-row small{display:block;color:#858791;font-size:9px;margin-top:4px}
  .project-card{padding:13px 11px;background:#22232a;border:1px solid #30313a;border-radius:6px}.project-icon{font-size:17px;color:#c9a66b;margin-bottom:9px}.project-card>b{display:block;font-size:11px;overflow:hidden;text-overflow:ellipsis}.project-card>small{display:block;color:#777984;font-size:9px;margin-top:4px}.project-divider{height:1px;background:#383941;margin:14px 0 10px}.project-stat{display:flex;justify-content:space-between;color:#777984;font-size:9px;margin:9px 0}.project-stat b{color:#c5c6cc;font-weight:500}.right-title{margin-top:26px;border-top:1px solid #30313a;padding-top:17px}.tree-row{display:flex;align-items:center;gap:8px;color:#b5b6bd;font-size:10px;padding:8px 4px}.tree-row>b{font-weight:500}.tree-icon{color:#c9a66b}.tree-row small,.tree-item small{margin-left:auto;color:#747680;font-size:9px}.tree-children{padding-left:10px}.tree-item{width:100%;display:flex;align-items:center;gap:8px;padding:7px 6px;border:0;background:transparent;color:#858791;font-size:9px;text-align:left;border-radius:3px}.tree-item.selected-tree{background:#332d22;color:#e0bd80}.muted{color:#656771}.right-footer{position:absolute;bottom:18px;left:13px;right:13px;display:grid;gap:7px}.right-footer button{background:#22232a;border:1px solid #353640;color:#aeb0b8;padding:9px;border-radius:4px;text-align:left;font-size:10px}
  .grid-edit-label{display:grid;gap:5px;margin-top:12px;color:#aeb0b8;font-size:9px}.grid-edit-label input{background:#202127;border:1px solid #41424a;color:#d5d5d0;padding:6px;border-radius:4px}
  .room-finish-assignment{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.room-finish-assignment label{display:flex;flex-direction:column;gap:5px;color:#aeb0b8;font-size:9px}.room-finish-assignment select{max-width:220px;background:#202127;color:#d7d7d3;border:1px solid #41424a;padding:6px;border-radius:4px}
  .assembly-assignment{margin:10px 0;padding:9px;background:#202127;border:1px solid #35363e;border-radius:5px}.assembly-assignment label{display:flex;flex-direction:column;gap:5px;color:#aeb0b8;font-size:9px}.assembly-assignment select{background:#17181d;color:#d7d7d3;border:1px solid #41424a;padding:6px;border-radius:4px;max-width:100%}.assembly-assignment small{display:block;color:#c9a66b;margin-top:6px;font-size:9px}.assembly-library{padding:0 6px;max-height:360px;overflow:auto}.assembly-create{display:flex;gap:5px;margin-bottom:8px}.assembly-create input,.layer-draft input,.layer-draft select{min-width:0;width:100%;background:#202127;color:#d5d5d0;border:1px solid #3a3b43;padding:6px;border-radius:3px;font-size:9px}.assembly-create button,.layer-draft button{background:#34352f;color:#d9c39c;border:1px solid #555044;padding:5px 8px;border-radius:3px;font-size:9px;white-space:nowrap}.assembly-card{border:1px solid #34353d;border-radius:5px;margin:8px 0;padding:7px}.assembly-card-head{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px}.assembly-card-head b{font-size:10px;color:#deded8}.assembly-card-head small{font-size:9px;color:#c9a66b}.assembly-layer{display:flex;align-items:center;gap:6px;padding:5px 0;border-top:1px solid #2f3037}.assembly-layer span{flex:1;min-width:0;display:grid;gap:3px}.assembly-layer input{min-width:0;width:100%;background:#202127;color:#d5d5d0;border:1px solid #3a3b43;padding:4px;border-radius:3px;font-size:8px}.assembly-layer>input{width:58px;background:#202127;color:#c9a66b;border:1px solid #3a3b43;padding:4px;font-size:8px}.assembly-layer button{background:transparent;border:0;color:#b77c6e;font-size:12px;padding:0 2px}.assembly-layer small{display:block;font-size:8px;color:#858791;margin-top:2px}.assembly-layer button{background:transparent;border:0;color:#b77c6e;font-size:14px}.layer-draft{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:8px}.layer-draft button{grid-column:span 2}
  .validation-panel{padding:0 6px;max-height:230px;overflow:auto}.validation-summary{display:flex;align-items:center;gap:8px;color:#92949d;font-size:9px;margin-bottom:8px}.validation-summary span{padding:4px 6px;background:#25262c;border-radius:3px}.validation-summary span.has-errors{color:#e5a091;background:#382723}.validation-summary span.clean{color:#9bc4a2}.validation-summary button{margin-left:auto;background:#24252b;border:1px solid #3a3b43;color:#aaa;padding:4px 6px;border-radius:3px;font-size:8px}.validation-clean{color:#9bc4a2;font-size:9px;padding:8px 2px}.validation-issue{width:100%;display:flex;align-items:flex-start;gap:7px;background:transparent;border:0;border-bottom:1px solid #30313a;padding:8px 2px;text-align:left;color:#b8b9c0}.validation-issue>span:nth-child(2){min-width:0}.validation-issue b{display:block;font-size:8px;color:#d4d4d0;font-weight:600}.validation-issue small{display:block;font-size:8px;line-height:1.4;color:#858791;margin-top:3px}.error-dot,.warning-dot{flex:0 0 5px;width:5px;height:5px;border-radius:50%;margin-top:4px;background:#d88e7c}.warning-dot{background:#c9a66b}.validation-issue .issue-id{margin-left:auto;color:#c9a66b;white-space:nowrap}.issue-overflow{display:block;color:#777984;padding:7px;font-size:8px}
  @media(max-width:1050px){.layout{grid-template-columns:180px minmax(0,1fr)}.right{display:none}.bar{gap:15px}.project-name{padding-left:15px}}
  @media(max-width:680px){.layout{grid-template-columns:54px minmax(0,1fr)}.left{padding:14px 5px}.panel-title,.tool small,.tool kbd,.setting,.level,.side-bottom{display:none}.tool{justify-content:center;padding:10px 2px}.tool>span:nth-child(2){display:none}.tool-icon{font-size:19px}.settings-title{display:block;font-size:0;padding:0;margin:12px 0;border:0}.bar{padding:0 10px}.brand{min-width:auto}.brand>span:nth-child(2),.project-name small{display:none}.project-name{padding-left:8px}.project-name input{width:95px}.head-actions .quiet{display:none}.drawing{margin:6px}.bottom-panel{height:115px;padding:10px}.properties-grid{grid-template-columns:repeat(2,1fr);margin-top:10px}.empty-properties{line-height:1.4}.status-right{display:none}}
</style>