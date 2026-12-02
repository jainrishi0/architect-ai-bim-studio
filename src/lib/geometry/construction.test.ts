import { describe, expect, it } from 'vitest';
import { summarizeAssembly, assemblyLayerQuantity } from './construction';
import type { WallAssembly } from '../model/types';

const validAssembly: WallAssembly = {
  id:'assembly-1',name:'Interior partition',category:'wall',
  layers:[
    {id:'layer-1',name:'Stud frame',material:'Timber',thickness:0.09,function:'structure'},
    {id:'layer-2',name:'Board',material:'Gypsum',thickness:0.0125,function:'finish'}
  ]
};

describe('construction assemblies',()=>{
  it('totals valid layer thicknesses and counts layers',()=>{
    expect(summarizeAssembly(validAssembly)).toMatchObject({totalThickness:0.1025,layerCount:2,valid:true,issues:[]});
  });
  it('rejects empty names, missing layers, duplicate IDs and invalid thickness',()=>{
    const invalid={...validAssembly,name:' ',layers:[{...validAssembly.layers[0],thickness:0},{...validAssembly.layers[0]}]};
    const result=summarizeAssembly(invalid);
    expect(result.valid).toBe(false);
    expect(result.issues.join(' ')).toContain('Assembly needs a name');
    expect(result.issues.join(' ')).toContain('positive finite thickness');
    expect(result.issues.join(' ')).toContain('unique');
  });
  it('calculates waste-adjusted area without allowing invalid quantities',()=>{
    expect(assemblyLayerQuantity(validAssembly.layers[0],100,10)).toBe(110);
    expect(assemblyLayerQuantity(validAssembly.layers[0],-2,10)).toBe(0);
    expect(assemblyLayerQuantity(validAssembly.layers[0],50,-3)).toBe(0);
  });
});
