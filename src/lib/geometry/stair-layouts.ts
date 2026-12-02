import type { Point2D, Stair } from '../model/types';

export interface StairFlightSpec { id:string; path:Point2D[]; width:number; rise:number; risers:number; }
export interface StairLandingSpec { afterFlightId:string; depth:number; width?:number; }
export interface StairTreadGeometry { index:number; elevation:number; center:Point2D; polygon:Point2D[]; }
export interface StairFlightGeometry {
  id:string; run:number; width:number; rise:number; risers:number;
  treadDepth:number; riserHeight:number; footprint:Point2D[]; treads:StairTreadGeometry[];
}
export interface StairLandingGeometry { afterFlightId:string; polygon:Point2D[]; elevation:number; }
export interface MultiFlightStairGeometry { flights:StairFlightGeometry[]; landings:StairLandingGeometry[]; totalRise:number; totalRun:number; }

function length(a:Point2D,b:Point2D):number{return Math.hypot(b.x-a.x,b.y-a.y);}
function add(a:Point2D,b:Point2D):Point2D{return{x:a.x+b.x,y:a.y+b.y};}
function scale(a:Point2D,s:number):Point2D{return{x:a.x*s,y:a.y*s};}
function normalize(a:Point2D):Point2D{const l=Math.hypot(a.x,a.y);if(l<1e-9)throw new Error('Stair path contains a zero-length segment.');return{x:a.x/l,y:a.y/l};}
function tangentAt(path:Point2D[],distance:number):{point:Point2D;tangent:Point2D}{
  let remaining=Math.max(0,distance);
  for(let i=1;i<path.length;i++){
    const segment=length(path[i-1],path[i]);
    if(remaining<=segment||i===path.length-1){const tangent=normalize({x:path[i].x-path[i-1].x,y:path[i].y-path[i-1].y});return{point:add(path[i-1],scale(tangent,Math.min(segment,remaining))),tangent};}
    remaining-=segment;
  }
  const tangent=normalize({x:path[path.length-1].x-path[path.length-2].x,y:path[path.length-1].y-path[path.length-2].y});
  return{point:path[path.length-1],tangent};
}
function offsetBoundary(path:Point2D[],distance:number):Point2D[]{
  const half=distance/2,result:Point2D[]=[];
  for(let i=0;i<path.length;i++){
    if(i===0||i===path.length-1){
      const next=i===0?path[1]:path[i],previous=i===0?path[0]:path[i-1];
      const tangent=normalize({x:next.x-previous.x,y:next.y-previous.y});
      const normal={x:-tangent.y,y:tangent.x};
      result.push(add(path[i],scale(normal,half)));
      continue;
    }
    const previous=path[i-1],next=path[i+1];
    const incoming=normalize({x:path[i].x-previous.x,y:path[i].y-previous.y});
    const outgoing=normalize({x:next.x-path[i].x,y:next.y-path[i].y});
    let normal={x:-(incoming.y+outgoing.y),y:incoming.x+outgoing.x};
    if(Math.hypot(normal.x,normal.y)<1e-6)normal={x:-incoming.y,y:incoming.x};
    normal=normalize(normal);
    const denominator=Math.max(.25,Math.abs(normal.x*(-incoming.y)+normal.y*incoming.x));
    result.push(add(path[i],scale(normal,half/denominator)));
  }
  return result;
}
function footprint(path:Point2D[],width:number):Point2D[]{
  const left=offsetBoundary(path,width),right=offsetBoundary(path,-width);
  return [...left,...right.reverse()];
}
function rectangleAt(point:Point2D,tangent:Point2D,width:number,depth:number):Point2D[]{
  const normal={x:-tangent.y,y:tangent.x},halfW=width/2,halfD=depth/2;
  return [add(add(point,scale(tangent,-halfD)),scale(normal,-halfW)),
    add(add(point,scale(tangent,halfD)),scale(normal,-halfW)),
    add(add(point,scale(tangent,halfD)),scale(normal,halfW)),
    add(add(point,scale(tangent,-halfD)),scale(normal,halfW))];
}

/** Builds treads along arbitrary multi-segment paths, including switchback and sampled curved paths. */
export function buildMultiFlightStair(flights:StairFlightSpec[],landings:StairLandingSpec[]=[]):MultiFlightStairGeometry{
  if(!flights.length)throw new Error('A stair needs at least one flight.');
  const landingByFlight=new Map(landings.map(landing=>[landing.afterFlightId,landing]));
  if(new Set(flights.map(flight=>flight.id)).size!==flights.length||flights.some(flight=>!flight.id.trim()))throw new Error('Stair flight IDs must be non-empty and unique.');
  if(landings.some(landing=>!Number.isFinite(landing.depth)||landing.depth<=0||(landing.width!==undefined&&(!Number.isFinite(landing.width)||landing.width<=0))||!flights.some(f=>f.id===landing.afterFlightId)))
    throw new Error('Each landing must reference a flight and have a positive finite depth.');
  let elevation=0,totalRun=0;const output:StairFlightGeometry[]=[],landingOutput:StairLandingGeometry[]=[];
  for(const flight of flights){
    if(flight.path.length<2||flight.path.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))||
      ![flight.width,flight.rise,flight.risers].every(Number.isFinite)||flight.width<=0||flight.rise<=0||
      !Number.isInteger(flight.risers)||flight.risers<1)throw new Error('Stair flight has invalid path, width, rise or riser count.');
    const run=flight.path.slice(1).reduce((sum,p,index)=>sum+length(flight.path[index],p),0);
    if(run<=1e-6)throw new Error('Stair flight run must be greater than zero.');
    const treadDepth=run/flight.risers,riserHeight=flight.rise/flight.risers,treads:StairTreadGeometry[]=[];
    for(let i=0;i<flight.risers;i++){
      const station=tangentAt(flight.path,(i+.5)*treadDepth);
      treads.push({index:i+1,elevation:elevation+(i+1)*riserHeight,center:station.point,
        polygon:rectangleAt(station.point,station.tangent,flight.width,treadDepth)});
    }
    output.push({id:flight.id,run,width:flight.width,rise:flight.rise,risers:flight.risers,treadDepth,riserHeight,
      footprint:footprint(flight.path,flight.width),treads});
    totalRun+=run;elevation+=flight.rise;
    const landing=landingByFlight.get(flight.id);
    if(landing){
      const end=tangentAt(flight.path,run),width=landing.width??flight.width,center=add(end.point,scale(end.tangent,landing.depth/2));
      landingOutput.push({afterFlightId:flight.id,polygon:rectangleAt(center,end.tangent,width,landing.depth),elevation});
      totalRun+=landing.depth;
    }
  }
  return{flights:output,landings:landingOutput,totalRise:elevation,totalRun};
}

/** Returns authored flight paths, or adapts a legacy straight Stair to one path-based flight. */
export function stairFlightSpecs(stair:Stair):StairFlightSpec[]{
  if(stair.flights?.length)return stair.flights.map(flight=>structuredClone(flight));
  const c=Math.cos(stair.rotation),s=Math.sin(stair.rotation);
  return[{id:stair.id,path:[{...stair.position},{x:stair.position.x+stair.run*c,y:stair.position.y+stair.run*s}],
    width:stair.width,rise:stair.rise,risers:stair.risers}];
}

/** Unified geometry path for both legacy straight and authored multi-flight stairs. */
export function buildStairAssemblyGeometry(stair:Stair):MultiFlightStairGeometry{
  return buildMultiFlightStair(stairFlightSpecs(stair),stair.landings??[]);
}

/** Separate footprints are preserved for drawing/export; the overall stair envelope is not used as a false polygon. */
export function stairAssemblyFootprints(stair:Stair):Point2D[][]{
  const geometry=buildStairAssemblyGeometry(stair);
  return[...geometry.flights.map(flight=>flight.footprint),...geometry.landings.map(landing=>landing.polygon)];
}

/** Creates a two-flight 180-degree switchback stair with a shared intermediate landing. */
export function createSwitchbackStair(stair:Stair,landingDepth=.9,gap=.12):Stair{
  if(stair.risers<2||!Number.isFinite(landingDepth)||landingDepth<=0||!Number.isFinite(gap)||gap<0)
    throw new Error('Switchback stair needs at least two risers, a positive landing depth and non-negative flight gap.');
  const firstRisers=Math.floor(stair.risers/2),secondRisers=stair.risers-firstRisers;
  const firstRun=stair.run/2,secondRun=stair.run-firstRun,c=Math.cos(stair.rotation),s=Math.sin(stair.rotation);
  const tangent={x:c,y:s},normal={x:-s,y:c},start={...stair.position};
  const turn={x:start.x+tangent.x*firstRun,y:start.y+tangent.y*firstRun};
  const secondStart={x:turn.x+tangent.x*landingDepth+normal.x*(stair.width+gap),
    y:turn.y+tangent.y*landingDepth+normal.y*(stair.width+gap)};
  const secondEnd={x:secondStart.x-tangent.x*secondRun,y:secondStart.y-tangent.y*secondRun};
  const firstId=stair.id+'-F1',secondId=stair.id+'-F2';
  const flights=[{id:firstId,path:[start,turn],width:stair.width,rise:stair.rise/2,risers:firstRisers},
    {id:secondId,path:[secondStart,secondEnd],width:stair.width,rise:stair.rise-stair.rise/2,risers:secondRisers}];
  const landings=[{afterFlightId:firstId,depth:landingDepth,width:2*stair.width+gap}];
  const geometry=buildMultiFlightStair(flights,landings);
  return{...stair,position:start,run:geometry.totalRun,rise:geometry.totalRise,risers:stair.risers,flights,landings};
}

/** Creates a curved stair around a circular centreline; rise is distributed over the sampled arc. */
export function createCurvedStair(stair:Stair,radius:number,sweepAngle=Math.PI/2,segments=24):Stair{
  const center={x:stair.position.x-radius*Math.cos(stair.rotation),y:stair.position.y-radius*Math.sin(stair.rotation)};
  const path=sampleCircularStairPath(center,radius,stair.rotation,sweepAngle,segments);
  const flight={id:stair.id+'-CURVE',path,width:stair.width,rise:stair.rise,risers:stair.risers};
  const geometry=buildMultiFlightStair([flight]);
  return{...stair,position:path[0],run:geometry.totalRun,flights:[flight],landings:[]};
}

/** Samples a circular centreline into points suitable for a curved stair flight. */
export function sampleCircularStairPath(center:Point2D,radius:number,startAngle:number,sweepAngle:number,segments=24):Point2D[]{
  if(![center.x,center.y,radius,startAngle,sweepAngle,segments].every(Number.isFinite)||radius<=0||
    !Number.isInteger(segments)||segments<2||Math.abs(sweepAngle)<1e-6||Math.abs(sweepAngle)>Math.PI*2+1e-7)
    throw new Error('Curved stair path needs a positive radius and a finite sweep between zero and one full turn.');
  return Array.from({length:segments+1},(_,i)=>{
    const angle=startAngle+sweepAngle*i/segments;
    return{x:center.x+radius*Math.cos(angle),y:center.y+radius*Math.sin(angle)};
  });
}
