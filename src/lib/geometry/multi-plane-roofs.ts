import type { Point2D } from '../model/types';

export interface Point3D { x: number; y: number; z: number; }
export interface RoofPlane { id: string; points: Point3D[]; area: number; }
export interface RectangularRoofSpec {
  id: string;
  outline: Point2D[];
  form: 'gable' | 'hip';
  ridgeAxis: 'x' | 'y';
  eaveElevation: number;
  pitchDegrees: number;
  thickness: number;
  overhang?: number;
}
export interface MultiPlaneRoofResult {
  planes: RoofPlane[];
  planArea: number;
  slopedArea: number;
  approximateVolume: number;
  ridgeLength: number;
}

function polygonArea2D(points: Point2D[]): number {
  let area = 0; for (let i = 0; i < points.length; i++) { const a = points[i], b = points[(i + 1) % points.length]; area += a.x * b.y - b.x * a.y; }
  return Math.abs(area) / 2;
}
function polygonArea3D(points: Point3D[]): number {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    x += a.y * b.z - a.z * b.y;
    y += a.z * b.x - a.x * b.z;
    z += a.x * b.y - a.y * b.x;
  }
  return Math.hypot(x, y, z) / 2;
}
interface RectangleFrame {
  origin:Point2D; axisU:Point2D; axisV:Point2D; width:number; depth:number;
}

/** Validates a four-corner rectangle in perimeter order, including rotated rectangles. */
function validateRectangle(points: Point2D[]): RectangleFrame {
  if(points.length!==4||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))){
    throw new Error('Multi-plane roof generator requires four finite rectangular footprint corners in perimeter order.');
  }
  const p0=points[0],p1=points[1],p2=points[2],p3=points[3];
  const u={x:p1.x-p0.x,y:p1.y-p0.y},v={x:p3.x-p0.x,y:p3.y-p0.y};
  const width=Math.hypot(u.x,u.y),depth=Math.hypot(v.x,v.y);
  if(width<=1e-7||depth<=1e-7)throw new Error('Roof footprint must have non-zero edge lengths.');
  const orthogonality=Math.abs(u.x*v.x+u.y*v.y)/(width*depth);
  const expected={x:p0.x+u.x+v.x,y:p0.y+u.y+v.y};
  if(orthogonality>1e-6||Math.hypot(p2.x-expected.x,p2.y-expected.y)>1e-6*Math.max(width,depth,1)){
    throw new Error('Roof footprint must be a non-degenerate rectangle with ordered corners.');
  }
  return{origin:{...p0},axisU:{x:u.x/width,y:u.y/width},axisV:{x:v.x/depth,y:v.y/depth},width,depth};
}

/**
 * Generates independent sloped roof planes for an axis-aligned rectangular
 * gable or hip roof over an axis-aligned or rotated rectangular footprint. Geometry is a conceptual surface model; framing, fascia,
 * gutters, valleys, penetrations and boolean solids are separate systems.
 */
export function buildMultiPlaneRoof(spec: RectangularRoofSpec): MultiPlaneRoofResult {
  if (![spec.eaveElevation,spec.pitchDegrees,spec.thickness,spec.overhang??0].every(Number.isFinite) ||
      spec.pitchDegrees <= 0 || spec.pitchDegrees > 75 || spec.thickness <= 0 || (spec.overhang??0) < 0) {
    throw new Error('Roof pitch, thickness, elevation or overhang is invalid.');
  }
  const bounds = validateRectangle(spec.outline), overhang = spec.overhang ?? 0;
  const uLength = spec.ridgeAxis === 'x' ? bounds.width : bounds.depth;
  const vDepth = (spec.ridgeAxis === 'x' ? bounds.depth : bounds.width) + 2 * overhang;
  const uMin = -overhang, uMax = uLength + overhang, vMin = -overhang, vMax = vDepth - overhang;
  const midV = (vMin + vMax) / 2, halfDepth = (vMax - vMin) / 2;
  const ridgeInset = spec.form === 'hip' ? halfDepth : 0;
  const ridgeStart = uMin + ridgeInset, ridgeEnd = uMax - ridgeInset;
  const pitch = Math.tan(spec.pitchDegrees * Math.PI / 180), ridgeZ = spec.eaveElevation + halfDepth * pitch;
  const toWorld = (u:number,v:number,z:number):Point3D => {
    const alongU=spec.ridgeAxis==='x'?u:v,alongV=spec.ridgeAxis==='x'?v:u;
    return{x:bounds.origin.x+bounds.axisU.x*alongU+bounds.axisV.x*alongV,
      y:bounds.origin.y+bounds.axisU.y*alongU+bounds.axisV.y*alongV,z};
  };
  const at = (u:number,v:number,z:number) => toWorld(u,v,z);
  const lowA=at(uMin,vMin,spec.eaveElevation), lowB=at(uMax,vMin,spec.eaveElevation);
  const highA=at(uMin,vMax,spec.eaveElevation), highB=at(uMax,vMax,spec.eaveElevation);
  const planes:RoofPlane[]=[];
  const add=(id:string,points:Point3D[])=>planes.push({id,points,area:polygonArea3D(points)});
  if (spec.form==='gable' || ridgeEnd-ridgeStart>1e-7) {
    const ridgeA=at(ridgeStart,midV,ridgeZ),ridgeB=at(ridgeEnd,midV,ridgeZ);
    add(spec.id+'-slope-a',[lowA,lowB,ridgeB,ridgeA]);
    add(spec.id+'-slope-b',[highA,ridgeA,ridgeB,highB]);
    if (spec.form==='hip') {
      add(spec.id+'-hip-a',[lowA,highA,ridgeA]);
      add(spec.id+'-hip-b',[lowB,ridgeB,highB]);
    }
  } else {
    const apex=at((uMin+uMax)/2,midV,ridgeZ);
    add(spec.id+'-hip-a',[lowA,lowB,apex]);
    add(spec.id+'-hip-b',[lowB,highB,apex]);
    add(spec.id+'-hip-c',[highB,highA,apex]);
    add(spec.id+'-hip-d',[highA,lowA,apex]);
  }
  const planArea=bounds.width*bounds.depth;
  const slopedArea=planes.reduce((sum,plane)=>sum+plane.area,0);
  return {planes,planArea,slopedArea,approximateVolume:slopedArea*spec.thickness,ridgeLength:Math.max(0,ridgeEnd-ridgeStart)};
}

/** Validates that a roof penetration polygon remains inside the rectangular roof footprint. */
export function validateRoofPenetration(outline: Point2D[], penetration: Point2D[]): { valid:boolean; reason?:string } {
  if (penetration.length < 3 || penetration.some((p)=>!Number.isFinite(p.x)||!Number.isFinite(p.y))) return {valid:false,reason:'Penetration must be a finite polygon with at least three vertices.'};
  const b=validateRectangle(outline),tol=1e-7;
  const inside=penetration.every(p=>{
    const dx=p.x-b.origin.x,dy=p.y-b.origin.y;
    const u=dx*b.axisU.x+dy*b.axisU.y,v=dx*b.axisV.x+dy*b.axisV.y;
    return u>=-tol&&u<=b.width+tol&&v>=-tol&&v<=b.depth+tol;
  });
  return inside?{valid:true}:{valid:false,reason:'Penetration extends beyond the roof footprint.'};
}
