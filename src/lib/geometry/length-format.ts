import type { LengthUnit } from '../model/types';

const factors:Record<LengthUnit,number>={mm:1000,cm:100,m:1,ft:1/0.3048,in:1/0.0254};
export function convertLengthFromMetres(value:number,unit:LengthUnit):number {
  if(!Number.isFinite(value))return 0;
  return value*factors[unit];
}
export function formatLength(valueMetres:number,unit:LengthUnit='m',precision=2):string {
  const value=convertLengthFromMetres(valueMetres,unit);
  const safePrecision=Math.max(0,Math.min(6,Number.isFinite(precision)?Math.trunc(precision):2));
  return value.toFixed(safePrecision)+' '+unit;
}
