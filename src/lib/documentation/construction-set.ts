import type { DrawingSheet, Level, Project } from '../model/types';
import { generatePlanSheetSvg } from './plan-sheet-svg';
import { generateSectionSvg } from './section-svg';
import { generateWallElevationSvg } from './wall-elevation-svg';

export interface DrawingSetPage { number:string; title:string; kind:'cover'|'plan'|'section'|'elevation'|'schedule'; }
export interface ConstructionSetResult { html:string; pages:DrawingSetPage[]; warnings:string[]; }

const esc=(v:unknown)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const table=(headers:string[],rows:(string|number)[][])=>'<table><thead><tr>'+headers.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+
  (rows.length?rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">No model data recorded</td></tr>')+'</tbody>';

function scopedProject(project:Project,level:Level):Project {
  const walls=project.walls.filter(w=>w.levelId===level.id),wallIds=new Set(walls.map(w=>w.id));
  return {...project,levels:[level],walls,openings:project.openings.filter(o=>wallIds.has(o.wallId)),
    rooms:project.rooms.filter(r=>r.levelId===level.id),furniture:project.furniture.filter(f=>f.levelId===level.id),
    slabs:(project.slabs??[]).filter(x=>x.levelId===level.id),columns:(project.columns??[]).filter(x=>x.levelId===level.id),
    beams:(project.beams??[]).filter(x=>x.levelId===level.id),stairs:(project.stairs??[]).filter(x=>x.levelId===level.id),
    ramps:(project.ramps??[]).filter(x=>x.levelId===level.id),railings:(project.railings??[]).filter(x=>x.levelId===level.id),
    roofs:(project.roofs??[]).filter(x=>x.levelId===level.id),mepDevices:(project.mepDevices??[]).filter(x=>x.levelId===level.id),
    mepRuns:(project.mepRuns??[]).filter(x=>x.levelId===level.id),
    dimensions:(project.dimensions??[]).filter(x=>x.levelId===level.id),
    annotations:(project.annotations??[]).filter(x=>x.levelId===level.id)};
}

function modelBounds(project:Project):{minX:number;maxX:number;minY:number;maxY:number}{
  const points=[...project.walls.flatMap(w=>[w.start,w.end]),...project.rooms.flatMap(r=>r.polygon),
    ...(project.slabs??[]).flatMap(x=>x.polygon),...(project.roofs??[]).flatMap(x=>x.polygon),
    ...project.furniture.map(f=>f.position),...(project.columns??[]).map(x=>x.position),
    ...(project.mepDevices??[]).map(x=>x.position),...(project.mepRuns??[]).flatMap(x=>[x.start,x.end])];
  if(!points.length)return{minX:0,maxX:4,minY:0,maxY:3};
  return{minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
    minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
}

/** Composes a multi-storey print set: plans, two sections/storey, wall elevations and model schedules. */
export function generateConstructionSet(project:Project,issue:{revision?:string;status?:string;date?:string}={}):ConstructionSetResult {
  const revision=issue.revision?.trim()||'00',status=issue.status?.trim()||'FOR COORDINATION';
  const issueDate=issue.date?.trim()||new Date().toISOString().slice(0,10);
  const pages:DrawingSetPage[]=[],warnings:string[]=[],body:string[]=[];
  const add=(title:string,kind:DrawingSetPage['kind'],markup:string)=>{
    const number='A-'+String(102+pages.length).padStart(3,'0');
    pages.push({number,title,kind});
    body.push('<section class="sheet"><header><div><b>'+esc(project.name)+'</b><span>'+esc(title)+'</span></div><strong>'+number+'</strong></header><main>'+markup+'</main><footer><span>ARCHITECT AI BIM STUDIO · '+esc(status)+'</span><span>REV '+esc(revision)+' · '+esc(issueDate)+'</span><span>'+number+'</span></footer></section>');
  };
  const register:string[][]=[];
  for(const level of project.levels){
    const scoped=scopedProject(project,level),b=modelBounds(scoped),pad=Math.max(.5,(b.maxX-b.minX)*.05,(b.maxY-b.minY)*.05);
    const sheet:DrawingSheet={id:'auto-'+level.id,name:level.name+' floor plan',number:'A-'+String(101+pages.length).padStart(3,'0'),paper:'A3',scale:'1:100',viewIds:[]};
    add(level.name+' · Floor plan','plan',generatePlanSheetSvg(scoped,sheet));
    register.push([pages[pages.length-1].number,level.name+' floor plan','1:100 fit']);
    const x=(b.minX+b.maxX)/2,y=(b.minY+b.maxY)/2;
    add(level.name+' · Section A-A','section',generateSectionSvg(scoped,{start:{x:b.minX-pad,y},end:{x:b.maxX+pad,y},name:'Section A-A · '+level.name}));
    register.push([pages[pages.length-1].number,level.name+' section A-A','Diagrammatic']);
    add(level.name+' · Section B-B','section',generateSectionSvg(scoped,{start:{x,y:b.minY-pad},end:{x,y:b.maxY+pad},name:'Section B-B · '+level.name}));
    register.push([pages[pages.length-1].number,level.name+' section B-B','Diagrammatic']);
    if(!scoped.walls.length)warnings.push(level.name+': no walls are available for wall-elevation sheets.');
    for(const wall of scoped.walls){
      add(level.name+' · Wall elevation '+wall.id,'elevation',generateWallElevationSvg(scoped,wall.id));
      register.push([pages[pages.length-1].number,'Wall elevation '+wall.id,'NTS']);
    }
  }
  const wallRows=project.walls.map(w=>[w.id,project.levels.find(l=>l.id===w.levelId)?.name??'Unassigned',Math.hypot(w.end.x-w.start.x,w.end.y-w.start.y).toFixed(2),w.thickness.toFixed(3),w.height.toFixed(2)]);
  const openingRows=project.openings.map(o=>[o.id,o.kind,o.wallId,o.width.toFixed(2),o.height.toFixed(2),o.sill.toFixed(2)]);
  const roomRows=project.rooms.map(r=>[r.name,project.levels.find(l=>l.id===r.levelId)?.name??'Unassigned',r.area.toFixed(2)]);
  const structureRows=[
    ...(project.columns??[]).map(x=>['Column',x.id,x.shape,x.height.toFixed(2)]),
    ...(project.beams??[]).map(x=>['Beam',x.id,Math.hypot(x.end.x-x.start.x,x.end.y-x.start.y).toFixed(2),x.depth.toFixed(2)]),
    ...(project.stairs??[]).map(x=>['Stair',x.id,String(x.risers),x.rise.toFixed(2)]),
    ...(project.ramps??[]).map(x=>['Ramp',x.id,x.run.toFixed(2),x.rise.toFixed(2)]),
    ...(project.railings??[]).map(x=>['Railing',x.id,Math.hypot(x.end.x-x.start.x,x.end.y-x.start.y).toFixed(2),x.height.toFixed(2)])
  ];
  const mepRows=[
    ...(project.mepDevices??[]).map(x=>['Device',x.id,x.system,x.kind,x.elevation.toFixed(2)]),
    ...(project.mepRuns??[]).map(x=>['Run',x.id,x.system,x.kind,Math.hypot(x.end.x-x.start.x,x.end.y-x.start.y).toFixed(2)+' m'])
  ];
  const firstSchedules='<div class="schedule-grid">'+
    '<article><h2>Wall schedule</h2>'+table(['Wall ID','Storey','Length m','Thickness m','Height m'],wallRows)+'</article>'+
    '<article><h2>Door / window schedule</h2>'+table(['Opening ID','Type','Host wall','Width m','Height m','Sill m'],openingRows)+'</article>'+
    '<article><h2>Room schedule</h2>'+table(['Room','Storey','Area m²'],roomRows)+'</article>'+
    '<article><h2>Structure schedule</h2>'+table(['Element','ID','Type / span','Size / rise m'],structureRows)+'</article>'+
    '<article><h2>MEP equipment / run schedule</h2>'+table(['Element','ID','System','Kind','Elevation / length'],mepRows)+'</article></div>';
  add('Schedules · Model quantities','schedule',firstSchedules);
  register.push([pages[pages.length-1].number,'Walls, openings, rooms, structure and MEP','Model-derived']);
  const finishRows=project.finishes.map(f=>[f.name,f.category,f.manufacturer??'',f.productCode??'',f.unit,f.unitCost===undefined?'—':String(f.unitCost)]);
  const roofRows=(project.roofs??[]).map(r=>[r.id,r.name,r.form??'single-plane',r.pitchDegrees+'°',r.thickness.toFixed(3)]);
  const cabinetryRows=project.furniture.filter(f=>['wardrobe','bookshelf','tv-console','nightstand','kitchen-base','kitchen-wall','kitchen-island','vanity'].includes(f.kind)).map(f=>{
    const p=f.parameters??{};return[f.id,f.kind,f.width.toFixed(2)+' × '+f.depth.toFixed(2)+' × '+f.height.toFixed(2),String(p.doorCount??0),String(p.drawerCount??0),String(p.shelfCount??0)];
  });
  add('Schedules · Finishes, roofs and joinery','schedule','<div class="schedule-grid">'+
    '<article><h2>Finish library</h2>'+table(['Finish','Category','Manufacturer','Product code','Unit','Unit cost'],finishRows)+'</article>'+
    '<article><h2>Roof schedule</h2>'+table(['Roof ID','Name','Form','Pitch','Thickness m'],roofRows)+'</article>'+
    '<article><h2>Cabinet / millwork index</h2>'+table(['Furniture ID','Type','Overall size m','Doors','Drawers','Shelves'],cabinetryRows)+'</article></div>');
  register.push([pages[pages.length-1].number,'Finishes, roofs and millwork index','Model-derived']);
  const cover='<div class="cover"><div class="eyebrow">ARCHITECT AI BIM STUDIO · DRAWING ISSUE</div><h1>'+esc(project.name)+'</h1><p>Model-derived architectural and interior construction set</p>'+
    '<div class="cover-meta"><div><small>REVISION</small><b>'+esc(revision)+'</b></div><div><small>ISSUE DATE</small><b>'+esc(issueDate)+'</b></div><div><small>STATUS</small><b>'+esc(status)+'</b></div><div><small>STOREYS</small><b>'+project.levels.length+'</b></div></div>'+
    '<h2>Drawing register</h2>'+table(['Drawing no.','Title','Scale / note'],register)+
    (warnings.length?'<h2>Drawing QA notes</h2><ul>'+warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'<p class="qa-ok">Automated pre-print checks: no missing wall elevation sheets were detected.</p>')+
    '<p class="disclaimer">Preliminary model-derived documentation. Verify dimensions, interfaces, structural design, service coordination and statutory requirements before construction.</p></div>';
  add('Cover, issue record and drawing register','cover',cover);
  const coverPage=pages.pop()!,coverBody=body.pop()!;
  pages.unshift({...coverPage,number:'A-101'});
  body.unshift(coverBody.replaceAll(coverPage.number,'A-101'));
  const total=pages.length;
  const numbered=body.map((html,index)=>html.replace(/<footer>[\s\S]*?<\/footer>/,
    '<footer><span>ARCHITECT AI BIM STUDIO · '+esc(status)+'</span><span>REV '+esc(revision)+' · '+esc(issueDate)+'</span><span>'+(index+1)+' / '+total+'</span></footer>')).join('');
  const styles='@page{size:A3 landscape;margin:8mm}*{box-sizing:border-box}body{margin:0;color:#222;font:10pt Arial,sans-serif}.sheet{width:100%;height:277mm;page-break-after:always;break-after:page;display:flex;flex-direction:column;overflow:hidden}.sheet:last-child{page-break-after:auto;break-after:auto}.sheet header{height:14mm;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #333;padding:0 4mm}.sheet header div{display:flex;gap:12mm;align-items:center}.sheet header span{color:#666}.sheet header strong{font-size:18pt}.sheet main{flex:1;min-height:0;overflow:hidden;padding:3mm}.sheet main>svg{display:block;width:100%;height:100%;object-fit:contain}.sheet footer{height:10mm;border-top:1px solid #333;display:flex;justify-content:space-between;align-items:center;padding:0 4mm;font-size:8pt;color:#555}.cover{padding:12mm 18mm}.eyebrow{letter-spacing:.18em;color:#777;font-size:9pt}.cover h1{font-size:34pt;margin:18mm 0 3mm}.cover p{font-size:14pt;color:#555}.cover-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:6mm;margin:15mm 0}.cover-meta div{border-top:1px solid #333;padding-top:3mm}.cover-meta small,.cover-meta b{display:block}.cover-meta b{font-size:14pt;margin-top:2mm}.cover h2,.schedule-grid h2{font-size:12pt;margin:6mm 0 3mm}.schedule-grid{display:grid;grid-template-columns:1fr 1fr;gap:5mm;align-content:start}.schedule-grid article{break-inside:avoid;overflow:hidden}.schedule-grid table,.cover table{width:100%;border-collapse:collapse;font-size:8pt}.schedule-grid th,.schedule-grid td,.cover th,.cover td{border:1px solid #bbb;padding:2mm;text-align:left}.schedule-grid th,.cover th{background:#e9e9e9}.qa-ok{margin-top:8mm;color:#285b43}.disclaimer{margin-top:12mm;font-size:8pt;color:#666}@media screen{body{background:#444;padding:8mm}.sheet{background:white;width:420mm;height:297mm;margin:0 auto 8mm;box-shadow:0 3px 16px #111}}@media print{body{background:white}.sheet{margin:0;box-shadow:none}}';
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+esc(project.name)+' · Drawing Set</title><style>'+styles+'</style></head><body>'+numbered+'</body></html>';
  return{html,pages,warnings};
}
