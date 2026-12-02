import type { Project } from './types';
import { summarizeAssembly } from '../geometry/construction';
import { buildStairAssemblyGeometry } from '../geometry/stair-layouts';

export type ModelIssueSeverity = 'error' | 'warning';
export interface ModelIssue { code: string; severity: ModelIssueSeverity; elementId?: string; message: string; }

/** Pure, repeatable checks suitable for an issue panel and pre-export gate. */
export function validateProject(project: Project): ModelIssue[] {
  const issues: ModelIssue[] = [];
  const ids = new Set<string>();
  const register = (id: string, kind: string) => {
    if (!id || ids.has(id)) issues.push({ code: 'DUPLICATE_OR_EMPTY_ID', severity: 'error', elementId: id, message: `${kind} has a missing or duplicate ID.` });
    ids.add(id);
  };
  const levelIds = new Set(project.levels.map((level) => level.id));
  project.levels.forEach((level) => {
    register(level.id, 'Level');
    if (!Number.isFinite(level.elevation)) issues.push({ code: 'INVALID_LEVEL_ELEVATION', severity: 'error', elementId: level.id, message: 'Level elevation must be finite.' });
  });
  project.wallAssemblies?.forEach((assembly) => {
    register(assembly.id, 'Wall assembly');
    const summary = summarizeAssembly(assembly);
    summary.issues.forEach((message) => issues.push({ code: 'INVALID_WALL_ASSEMBLY', severity: 'error', elementId: assembly.id, message }));
  });
  project.grids?.forEach((axis) => {
    register(axis.id, 'Grid axis');
    if (!axis.name.trim() || ![axis.start.x, axis.start.y, axis.end.x, axis.end.y].every(Number.isFinite) ||
        Math.hypot(axis.end.x - axis.start.x, axis.end.y - axis.start.y) <= 1e-6) {
      issues.push({ code: 'INVALID_GRID_AXIS', severity: 'error', elementId: axis.id, message: 'Grid axis needs a name and finite, distinct endpoints.' });
    }
  });
  project.walls.forEach((wall) => {
    register(wall.id, 'Wall');
    if (!levelIds.has(wall.levelId)) issues.push({ code: 'MISSING_LEVEL', severity: 'error', elementId: wall.id, message: 'Wall references a level that does not exist.' });
    const length = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
    if (!Number.isFinite(length) || length <= 1e-6) issues.push({ code: 'DEGENERATE_WALL', severity: 'error', elementId: wall.id, message: 'Wall length must be greater than zero.' });
    if (!Number.isFinite(wall.thickness) || wall.thickness <= 0 || !Number.isFinite(wall.height) || wall.height <= 0) issues.push({ code: 'INVALID_WALL_DIMENSIONS', severity: 'error', elementId: wall.id, message: 'Wall thickness and height must be positive finite values.' });
    if (![wall.start.x, wall.start.y, wall.end.x, wall.end.y].every(Number.isFinite)) issues.push({ code: 'NON_FINITE_WALL_COORDINATE', severity: 'error', elementId: wall.id, message: 'Wall endpoints must contain finite coordinates.' });
    if (wall.finishId && !project.finishes.some((finish) => finish.id === wall.finishId)) issues.push({ code: 'UNKNOWN_WALL_FINISH', severity: 'warning', elementId: wall.id, message: 'Assigned wall finish is missing from the project library.' });
    if (wall.assemblyId && !project.wallAssemblies?.some((assembly) => assembly.id === wall.assemblyId)) issues.push({ code: 'UNKNOWN_WALL_ASSEMBLY', severity: 'warning', elementId: wall.id, message: 'Assigned wall assembly is missing.' });
  });
  project.openings.forEach((opening) => {
    register(opening.id, 'Opening');
    const wall = project.walls.find((candidate) => candidate.id === opening.wallId);
    if (!wall) { issues.push({ code: 'ORPHAN_OPENING', severity: 'error', elementId: opening.id, message: 'Opening host wall does not exist.' }); return; }
    if (![opening.offset, opening.width, opening.height, opening.sill].every(Number.isFinite)) {
      issues.push({ code: 'NON_FINITE_OPENING', severity: 'error', elementId: opening.id, message: 'Opening placement and dimensions must be finite numbers.' }); return;
    }
    const wallLength = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
    if (opening.offset < 0 || opening.width <= 0 || opening.offset + opening.width > wallLength + 1e-6 || opening.height <= 0 || opening.sill < 0 || opening.sill + opening.height > wall.height + 1e-6) {
      issues.push({ code: 'OPENING_OUT_OF_HOST_BOUNDS', severity: 'error', elementId: opening.id, message: 'Opening dimensions or placement exceed its host wall.' });
    }
  });
  project.slabs?.forEach((slab) => {
    register(slab.id, 'Floor slab');
    if (slab.polygon.length < 3 || slab.polygon.some(point=>!Number.isFinite(point.x)||!Number.isFinite(point.y)) ||
        !Number.isFinite(slab.thickness)||slab.thickness<=0) issues.push({code:'INVALID_SLAB_GEOMETRY',severity:'error',elementId:slab.id,message:'Slab needs a finite polygon with at least three points and positive thickness.'});
    if (slab.holes?.some(hole=>hole.length<3||hole.some(point=>!Number.isFinite(point.x)||!Number.isFinite(point.y)))) issues.push({code:'INVALID_SLAB_VOID',severity:'error',elementId:slab.id,message:'Slab voids must be finite polygons with at least three points.'});
    if (!levelIds.has(slab.levelId)) issues.push({code:'MISSING_LEVEL',severity:'error',elementId:slab.id,message:'Slab references a level that does not exist.'});
    if (slab.finishId&&!project.finishes.some(finish=>finish.id===slab.finishId)) issues.push({code:'UNKNOWN_SLAB_FINISH',severity:'warning',elementId:slab.id,message:'Slab finish is missing from the material library.'});
  });
  project.roofs?.forEach(roof=>{
    register(roof.id,'Roof');
    if(!levelIds.has(roof.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:roof.id,message:'Roof references a level that does not exist.'});
    if(roof.polygon.length<3||roof.polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))||!Number.isFinite(roof.thickness)||roof.thickness<=0||!Number.isFinite(roof.pitchDegrees)||roof.pitchDegrees<0||roof.pitchDegrees>75||!Number.isFinite(roof.slopeDirection)||!Number.isFinite(roof.elevationOffset)||(roof.form!==undefined&&!['single-plane','gable','hip'].includes(roof.form))||(roof.ridgeAxis!==undefined&&!['x','y'].includes(roof.ridgeAxis))||(roof.overhang!==undefined&&(!Number.isFinite(roof.overhang)||roof.overhang<0)))issues.push({code:'INVALID_ROOF_GEOMETRY',severity:'error',elementId:roof.id,message:'Roof needs a finite polygon, positive thickness, valid form and pitch from 0° to 75°; overhang must be non-negative.'});
    if(roof.finishId&&!project.finishes.some(f=>f.id===roof.finishId))issues.push({code:'UNKNOWN_ROOF_FINISH',severity:'warning',elementId:roof.id,message:'Roof finish is missing from the material library.'});
  });
  project.railings?.forEach(railing=>{
    register(railing.id,'Railing');
    if(!levelIds.has(railing.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:railing.id,message:'Railing references a level that does not exist.'});
    const length=Math.hypot(railing.end.x-railing.start.x,railing.end.y-railing.start.y);
    if(![railing.start.x,railing.start.y,railing.end.x,railing.end.y,railing.height,railing.profileWidth,railing.postSpacing,railing.baseOffset,length].every(Number.isFinite)||length<=1e-6||railing.height<=0||railing.profileWidth<=0||railing.postSpacing<=0)issues.push({code:'INVALID_RAILING_GEOMETRY',severity:'error',elementId:railing.id,message:'Railing span, height, profile and post spacing must be positive and finite.'});
    if(railing.finishId&&!project.finishes.some(f=>f.id===railing.finishId))issues.push({code:'UNKNOWN_RAILING_FINISH',severity:'warning',elementId:railing.id,message:'Railing finish is missing from the material library.'});
  });
  project.mepDevices?.forEach(device=>{
    register(device.id,'MEP device');
    if(!levelIds.has(device.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:device.id,message:'MEP device references a missing level.'});
    if(![device.position.x,device.position.y,device.width,device.depth,device.height,device.elevation,device.rotation].every(Number.isFinite)||
      device.width<=0||device.depth<=0||device.height<=0)issues.push({code:'INVALID_MEP_DEVICE',severity:'error',elementId:device.id,message:'MEP device placement and dimensions must be finite with positive width, depth and height.'});
    if(device.flowRate!==undefined&&(!Number.isFinite(device.flowRate)||device.flowRate<0))issues.push({code:'INVALID_MEP_FLOW',severity:'warning',elementId:device.id,message:'MEP device flow rate must be non-negative and finite.'});
    if(device.electricalLoad!==undefined&&(!Number.isFinite(device.electricalLoad)||device.electricalLoad<0))issues.push({code:'INVALID_MEP_LOAD',severity:'warning',elementId:device.id,message:'MEP device electrical load must be non-negative and finite.'});
  });
  project.mepRuns?.forEach(run=>{
    register(run.id,'MEP run');
    if(!levelIds.has(run.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:run.id,message:'MEP run references a missing level.'});
    const length=Math.hypot(run.end.x-run.start.x,run.end.y-run.start.y);
    const dims=[run.start.x,run.start.y,run.end.x,run.end.y,run.width,run.height,run.elevation,length,run.insulationThickness??0];
    if(!dims.every(Number.isFinite)||length<=1e-6||run.width<=0||run.height<=0||(run.insulationThickness??0)<0||
      (run.kind==='pipe'&&(!Number.isFinite(run.diameter)||!run.diameter||run.diameter<=0)))
      issues.push({code:'INVALID_MEP_RUN',severity:'error',elementId:run.id,message:'MEP run needs finite distinct endpoints, positive dimensions and a positive pipe diameter for pipe runs.'});
  });
  project.ramps?.forEach(ramp=>{
    register(ramp.id,'Ramp');
    if(!levelIds.has(ramp.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:ramp.id,message:'Ramp references a level that does not exist.'});
    if(![ramp.position.x,ramp.position.y,ramp.width,ramp.run,ramp.rise,ramp.thickness,ramp.rotation].every(Number.isFinite)||ramp.width<=0||ramp.run<=0||ramp.rise<0||ramp.thickness<=0)issues.push({code:'INVALID_RAMP_GEOMETRY',severity:'error',elementId:ramp.id,message:'Ramp dimensions must be finite, with positive width/run/thickness and non-negative rise.'});
    if(ramp.run>0&&ramp.rise/ramp.run>1/12+1e-6)issues.push({code:'RAMP_SLOPE_EXCEEDS_1_12',severity:'warning',elementId:ramp.id,message:'Ramp slope exceeds the 1:12 design target; verify applicable accessibility rules and landings.'});
    if(ramp.finishId&&!project.finishes.some(f=>f.id===ramp.finishId))issues.push({code:'UNKNOWN_RAMP_FINISH',severity:'warning',elementId:ramp.id,message:'Ramp finish is missing from the material library.'});
  });
  project.stairs?.forEach(stair=>{
    register(stair.id,'Stair');
    if(!levelIds.has(stair.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:stair.id,message:'Stair references a level that does not exist.'});
    if(![stair.position.x,stair.position.y,stair.width,stair.run,stair.rise,stair.rotation,stair.risers].every(Number.isFinite)||stair.width<=0||stair.run<=0||stair.rise<=0||!Number.isInteger(stair.risers)||stair.risers<1)issues.push({code:'INVALID_STAIR_GEOMETRY',severity:'error',elementId:stair.id,message:'Stair needs finite positive dimensions and a positive integer riser count.'});
    if(stair.flights?.length){
      try{
        const geometry=buildStairAssemblyGeometry(stair);
        if(!geometry.flights.length||geometry.flights.some(flight=>flight.treads.length!==flight.risers))throw new Error('Stair flight tessellation is incomplete.');
      }catch(error){
        issues.push({code:'INVALID_STAIR_ASSEMBLY',severity:'error',elementId:stair.id,
          message:error instanceof Error?error.message:'Stair flight or landing geometry is invalid.'});
      }
    }
    if(stair.finishId&&!project.finishes.some(f=>f.id===stair.finishId))issues.push({code:'UNKNOWN_STAIR_FINISH',severity:'warning',elementId:stair.id,message:'Stair finish is missing from the material library.'});
  });
  project.beams?.forEach(beam=>{
    register(beam.id,'Beam');
    if(!levelIds.has(beam.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:beam.id,message:'Beam references a level that does not exist.'});
    const length=Math.hypot(beam.end.x-beam.start.x,beam.end.y-beam.start.y);
    if(![beam.start.x,beam.start.y,beam.end.x,beam.end.y,beam.width,beam.depth,beam.elevationOffset,length].every(Number.isFinite)||length<=1e-6||beam.width<=0||beam.depth<=0)issues.push({code:'INVALID_BEAM_GEOMETRY',severity:'error',elementId:beam.id,message:'Beam endpoints must be distinct and dimensions positive and finite.'});
    if(beam.finishId&&!project.finishes.some(f=>f.id===beam.finishId))issues.push({code:'UNKNOWN_BEAM_FINISH',severity:'warning',elementId:beam.id,message:'Beam finish is missing from the material library.'});
  });
  project.columns?.forEach((column) => {
    register(column.id, 'Column');
    if(!levelIds.has(column.levelId))issues.push({code:'MISSING_LEVEL',severity:'error',elementId:column.id,message:'Column references a level that does not exist.'});
    if(![column.position.x,column.position.y,column.width,column.depth,column.height,column.rotation].every(Number.isFinite)||column.width<=0||column.depth<=0||column.height<=0)issues.push({code:'INVALID_COLUMN_GEOMETRY',severity:'error',elementId:column.id,message:'Column placement and dimensions must be finite; dimensions must be positive.'});
    if(column.shape!=='rectangular'&&column.shape!=='circular')issues.push({code:'INVALID_COLUMN_SHAPE',severity:'error',elementId:column.id,message:'Column shape must be rectangular or circular.'});
    if(column.finishId&&!project.finishes.some(f=>f.id===column.finishId))issues.push({code:'UNKNOWN_COLUMN_FINISH',severity:'warning',elementId:column.id,message:'Column finish is missing from the material library.'});
  });
  project.rooms.forEach((room) => {
    register(room.id, 'Room');
    if (room.polygon.length < 3 || !Number.isFinite(room.area) || room.area <= 0) issues.push({ code: 'INVALID_ROOM_GEOMETRY', severity: 'warning', elementId: room.id, message: 'Room needs a valid polygon and positive area.' });
    if (room.polygon.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) issues.push({ code: 'NON_FINITE_ROOM_COORDINATE', severity: 'error', elementId: room.id, message: 'Room boundary contains a non-finite point.' });
    for (const finishId of [room.floorFinishId, room.ceilingFinishId, room.wallFinishId]) if (finishId && !project.finishes.some((finish) => finish.id === finishId)) issues.push({ code: 'UNKNOWN_ROOM_FINISH', severity: 'warning', elementId: room.id, message: 'Room references a finish missing from the project library.' });
    if (!levelIds.has(room.levelId)) issues.push({ code: 'MISSING_LEVEL', severity: 'error', elementId: room.id, message: 'Room references a level that does not exist.' });
  });
  project.finishes.forEach((finish) => {
    register(finish.id, 'Material finish');
    if (!finish.name.trim() || !/^#[0-9a-fA-F]{6}$/.test(finish.colorHex)) issues.push({ code: 'INVALID_FINISH_METADATA', severity: 'warning', elementId: finish.id, message: 'Material finish needs a name and six-digit hexadecimal color.' });
    if (finish.unitCost !== undefined && (!Number.isFinite(finish.unitCost) || finish.unitCost < 0)) issues.push({ code: 'INVALID_FINISH_COST', severity: 'warning', elementId: finish.id, message: 'Finish unit cost must be non-negative and finite.' });
  });
  project.dimensions?.forEach((dimension) => {
    register(dimension.id, 'Dimension');
    if (![dimension.start.x, dimension.start.y, dimension.end.x, dimension.end.y, dimension.offset].every(Number.isFinite) || Math.hypot(dimension.end.x-dimension.start.x,dimension.end.y-dimension.start.y)<=1e-6) issues.push({ code: 'INVALID_DIMENSION_GEOMETRY', severity: 'error', elementId: dimension.id, message: 'Dimension needs finite coordinates and distinct endpoints.' });
    if (!levelIds.has(dimension.levelId)) issues.push({ code: 'MISSING_LEVEL', severity: 'error', elementId: dimension.id, message: 'Dimension references a missing level.' });
  });
  project.annotations?.forEach((annotation) => {
    register(annotation.id, 'Annotation');
    if (!annotation.text.trim() || !Number.isFinite(annotation.position.x) || !Number.isFinite(annotation.position.y)) issues.push({ code: 'INVALID_ANNOTATION', severity: 'warning', elementId: annotation.id, message: 'Annotation text and position must be valid.' });
    if (!levelIds.has(annotation.levelId)) issues.push({ code: 'MISSING_LEVEL', severity: 'error', elementId: annotation.id, message: 'Annotation references a missing level.' });
  });
  project.furniture.forEach((item) => {
    register(item.id, 'Furniture');
    if (![item.width, item.depth, item.height].every((value) => Number.isFinite(value) && value > 0)) issues.push({ code: 'INVALID_FURNITURE_DIMENSIONS', severity: 'error', elementId: item.id, message: 'Furniture dimensions must be positive and finite.' });
    if (![item.position.x, item.position.y, item.rotation].every(Number.isFinite)) issues.push({ code: 'NON_FINITE_FURNITURE_PLACEMENT', severity: 'error', elementId: item.id, message: 'Furniture position and rotation must be finite.' });
    if (!levelIds.has(item.levelId)) issues.push({ code: 'MISSING_LEVEL', severity: 'error', elementId: item.id, message: 'Furniture references a level that does not exist.' });
  });
  return issues;
}
