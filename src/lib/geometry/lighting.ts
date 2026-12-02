import type { Point2D, MEPDevice } from '../model/types';

export type CeilingElementKind = 'light' | 'diffuser' | 'sprinkler' | 'speaker' | 'access-panel' | 'beam';
export interface CeilingElement {
  id: string;
  kind: CeilingElementKind;
  position: Point2D;
  width: number;
  depth: number;
  rotation: number;
  elevation: number;
}
export interface LightingCalculation {
  roomArea: number;
  targetLux: number;
  fixtureLumens: number;
  utilizationFactor: number;
  maintenanceFactor: number;
  requiredFixtures: number;
  estimatedLux: number;
}
export interface CeilingLayoutSpec {
  roomId: string;
  roomPolygon: Point2D[];
  targetLux: number;
  fixtureLumens: number;
  utilizationFactor: number;
  maintenanceFactor: number;
  fixtureWidth: number;
  fixtureDepth: number;
  ceilingElevation: number;
  wallOffset?: number;
  obstacles?: { id: string; polygon: Point2D[] }[];
}
export interface CeilingLayoutResult {
  calculation: LightingCalculation;
  fixtures: CeilingElement[];
  unplacedFixtures: number;
}

function polygonArea(polygon: Point2D[]): number {
  let sum = 0; for (let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];sum+=a.x*b.y-b.x*a.y;} return Math.abs(sum)/2;
}
function inside(point: Point2D, polygon: Point2D[]): boolean {
  let value=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)value=!value;
  }
  return value;
}
function segmentDistance(point:Point2D,a:Point2D,b:Point2D):number{
  const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;if(l2<1e-12)return Math.hypot(point.x-a.x,point.y-a.y);
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/l2));
  return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy);
}
function edgeDistance(point:Point2D,polygon:Point2D[]):number{
  let result=Infinity;for(let i=0;i<polygon.length;i++)result=Math.min(result,segmentDistance(point,polygon[i],polygon[(i+1)%polygon.length]));return result;
}

export function calculateLightingRequirement(roomArea:number,targetLux:number,fixtureLumens:number,
  utilizationFactor:number,maintenanceFactor:number):LightingCalculation{
  if(![roomArea,targetLux,fixtureLumens,utilizationFactor,maintenanceFactor].every(Number.isFinite)||
    roomArea<=0||targetLux<=0||fixtureLumens<=0||utilizationFactor<=0||utilizationFactor>1||maintenanceFactor<=0||maintenanceFactor>1)
    throw new Error('Lighting inputs must be positive; utilization and maintenance factors must be within (0, 1].');
  const requiredFixtures=Math.ceil(roomArea*targetLux/(fixtureLumens*utilizationFactor*maintenanceFactor));
  return{roomArea,targetLux,fixtureLumens,utilizationFactor,maintenanceFactor,requiredFixtures,
    estimatedLux:requiredFixtures*fixtureLumens*utilizationFactor*maintenanceFactor/roomArea};
}

/** Produces an evenly distributed preliminary ceiling-light grid inside a room polygon. */
export function generateCeilingLightLayout(spec:CeilingLayoutSpec):CeilingLayoutResult{
  const offset=spec.wallOffset??0;
  if(spec.roomPolygon.length<3||![spec.fixtureWidth,spec.fixtureDepth,spec.ceilingElevation,offset].every(Number.isFinite)||
    spec.fixtureWidth<=0||spec.fixtureDepth<=0||offset<0)throw new Error('Ceiling layout needs a valid room polygon and positive fixture dimensions.');
  const calculation=calculateLightingRequirement(polygonArea(spec.roomPolygon),spec.targetLux,spec.fixtureLumens,
    spec.utilizationFactor,spec.maintenanceFactor);
  const minX=Math.min(...spec.roomPolygon.map(p=>p.x)),maxX=Math.max(...spec.roomPolygon.map(p=>p.x));
  const minY=Math.min(...spec.roomPolygon.map(p=>p.y)),maxY=Math.max(...spec.roomPolygon.map(p=>p.y));
  const width=maxX-minX,depth=maxY-minY;
  let columns=Math.max(1,Math.ceil(Math.sqrt(calculation.requiredFixtures*width/Math.max(depth,1e-6))));
  let rows=Math.max(1,Math.ceil(calculation.requiredFixtures/columns));
  const obstacles=spec.obstacles??[];
  const valid=(point:Point2D)=>inside(point,spec.roomPolygon)&&edgeDistance(point,spec.roomPolygon)+1e-7>=offset&&
    !obstacles.some(o=>o.polygon.length>=3&&(inside(point,o.polygon)||edgeDistance(point,o.polygon)<Math.min(spec.fixtureWidth,spec.fixtureDepth)/2));
  let fixtures:CeilingElement[]=[];
  for(let attempt=0;attempt<12;attempt++){
    fixtures=[];
    const stepX=width/columns,stepY=depth/rows;
    for(let row=0;row<rows&&fixtures.length<calculation.requiredFixtures;row++)for(let column=0;column<columns&&fixtures.length<calculation.requiredFixtures;column++){
      const position={x:minX+(column+.5)*stepX,y:minY+(row+.5)*stepY};
      if(valid(position))fixtures.push({id:spec.roomId+'-L'+String(fixtures.length+1).padStart(2,'0'),kind:'light',position,
        width:spec.fixtureWidth,depth:spec.fixtureDepth,rotation:0,elevation:spec.ceilingElevation});
    }
    if(fixtures.length===calculation.requiredFixtures)break;
    columns+=1;rows+=1;
  }
  return{calculation,fixtures,unplacedFixtures:calculation.requiredFixtures-fixtures.length};
}

/** Converts a calculated RCP grid into persistent lighting devices in the BIM model. */
export function ceilingLayoutToMepDevices(roomId:string,levelId:string,layout:CeilingLayoutResult):MEPDevice[]{
  return layout.fixtures.map(fixture=>({
    id:fixture.id,name:'RCP luminaire '+fixture.id,kind:'light',system:'lighting',
    position:{...fixture.position},width:fixture.width,depth:fixture.depth,height:.06,
    elevation:fixture.elevation,rotation:fixture.rotation,levelId,
    properties:[{name:'GeneratedBy',value:'RCP layout'},{name:'RoomId',value:roomId},
      {name:'TargetLux',value:layout.calculation.targetLux},{name:'FixtureLumens',value:layout.calculation.fixtureLumens}]
  }));
}

export interface CeilingCoordinationIssue { code:'RCP_ELEMENT_OVERLAP'|'RCP_ELEMENT_CLEARANCE'; elementId:string; relatedId:string; message:string; }
/** Axis-aligned clearance screen for reflected-ceiling devices and structural obstructions. */
export function checkCeilingCoordination(elements:CeilingElement[],minimumGap=0.15):CeilingCoordinationIssue[]{
  if(!Number.isFinite(minimumGap)||minimumGap<0)throw new Error('Minimum ceiling-device gap must be finite and non-negative.');
  const issues:CeilingCoordinationIssue[]=[];
  for(let i=0;i<elements.length;i++)for(let j=i+1;j<elements.length;j++){
    const a=elements[i],b=elements[j];if(![a.position.x,a.position.y,b.position.x,b.position.y,a.width,a.depth,b.width,b.depth].every(Number.isFinite))continue;
    const overlapX=(a.width+b.width)/2-Math.abs(a.position.x-b.position.x);
    const overlapY=(a.depth+b.depth)/2-Math.abs(a.position.y-b.position.y);
    if(overlapX>0&&overlapY>0)issues.push({code:'RCP_ELEMENT_OVERLAP',elementId:a.id,relatedId:b.id,message:a.kind+' overlaps '+b.kind+' in the ceiling plan.'});
    else if(Math.max(overlapX,overlapY)>-minimumGap)issues.push({code:'RCP_ELEMENT_CLEARANCE',elementId:a.id,relatedId:b.id,message:'Ceiling device separation is below the configured coordination gap.'});
  }
  return issues;
}
