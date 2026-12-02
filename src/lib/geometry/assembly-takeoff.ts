import type { Project } from '../model/types';
import { distance } from './measure';

export interface AssemblyTakeoffRow {
  assemblyId:string; assemblyName:string; layerId:string; layerName:string; material:string;
  thickness:number; netArea:number; orderArea:number; volume:number; wastePercent:number;
}

/** Quantity schedule for modeled walls, deducting hosted opening area before layer waste. */
export function buildAssemblyTakeoff(project:Project):AssemblyTakeoffRow[] {
  const grouped=new Map<string,AssemblyTakeoffRow>();
  for(const wall of project.walls) {
    const assembly=project.wallAssemblies?.find(a=>a.id===wall.assemblyId);
    if(!assembly)continue;
    const length=distance(wall.start,wall.end);
    const openingArea=project.openings.filter(o=>o.wallId===wall.id).reduce((sum,o)=>sum+Math.max(0,o.width)*Math.max(0,o.height),0);
    const netArea=Math.max(0,length*Math.max(0,wall.height)-openingArea);
    for(const layer of assembly.layers) {
      const key=assembly.id+'|'+layer.id;
      const waste=Math.max(0,project.finishes.find(f=>f.id===layer.finishId)?.wastePercent??0);
      const orderArea=netArea*(1+waste/100);
      const row=grouped.get(key)??{assemblyId:assembly.id,assemblyName:assembly.name,layerId:layer.id,layerName:layer.name,material:layer.material,thickness:layer.thickness,netArea:0,orderArea:0,volume:0,wastePercent:waste};
      row.netArea+=netArea;row.orderArea+=orderArea;row.volume+=orderArea*Math.max(0,layer.thickness);
      grouped.set(key,row);
    }
  }
  return [...grouped.values()].sort((a,b)=>a.assemblyName.localeCompare(b.assemblyName)||a.layerName.localeCompare(b.layerName));
}
