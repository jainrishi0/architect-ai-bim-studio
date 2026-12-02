import type { ConstructionLayer, WallAssembly } from '../model/types';

export interface AssemblySummary { totalThickness: number; layerCount: number; valid: boolean; issues: string[]; }

/** Construction layers are ordered from exterior to interior; thickness is stored in project model units. */
export function summarizeAssembly(assembly: WallAssembly): AssemblySummary {
  const issues: string[] = [];
  if (!assembly.name.trim()) issues.push('Assembly needs a name.');
  if (assembly.layers.length === 0) issues.push('Assembly must contain at least one layer.');
  const ids = new Set<string>();
  for (const layer of assembly.layers) {
    if (!layer.id || ids.has(layer.id)) issues.push('Layer IDs must be present and unique.');
    ids.add(layer.id);
    if (!layer.name.trim()) issues.push(`Layer ${layer.id || '(unnamed)'} needs a name.`);
    if (!Number.isFinite(layer.thickness) || layer.thickness <= 0) issues.push(`Layer "${layer.name}" must have a positive finite thickness.`);
  }
  const totalThickness = assembly.layers.reduce((sum, layer) => sum + (Number.isFinite(layer.thickness) && layer.thickness > 0 ? layer.thickness : 0), 0);
  return { totalThickness, layerCount: assembly.layers.length, valid: issues.length === 0, issues };
}

export function assemblyLayerQuantity(layer: ConstructionLayer, netArea: number, wastePercent = 0): number {
  if (!Number.isFinite(netArea) || netArea < 0 || !Number.isFinite(wastePercent) || wastePercent < 0) return 0;
  return Math.round(netArea * (1 + wastePercent / 100) * 1e9) / 1e9;
}
