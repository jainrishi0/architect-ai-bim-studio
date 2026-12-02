import {describe,it,expect} from 'vitest';
import {buildCabinetAssembly,cabinetSpecFromFurniture,type CabinetSpec} from './cabinetry';

const spec:CabinetSpec={id:'CAB-01',name:'Base unit',configuration:'base',width:0.9,depth:0.6,height:0.86,
  panelThickness:0.018,backThickness:0.006,toeKickHeight:0.1,shelfCount:1,doorCount:2,drawerCount:2,
  reveal:0.003,drawerClearance:0.002,includeBack:true};

describe('parametric cabinet assembly',()=>{
  it('generates a deterministic panel cut list and hardware quantities',()=>{
    const result=buildCabinetAssembly(spec);
    expect(result.cabinetId).toBe('CAB-01');
    expect(result.parts.filter(p=>p.category==='carcass')).toHaveLength(4);
    expect(result.parts.filter(p=>p.category==='door')).toHaveLength(2);
    expect(result.parts.filter(p=>p.category==='drawer-front')).toHaveLength(2);
    expect(result.parts.filter(p=>p.category==='shelf')).toHaveLength(1);
    expect(result.hardware).toContainEqual({kind:'drawer-runner-pair',quantity:2,note:'One matched runner pair per drawer.'});
    expect(result.hardware.find(h=>h.kind==='hinge')?.quantity).toBe(4);
    expect(result.frontFaceArea).toBeGreaterThan(0);
    expect(result.totalPanelVolume).toBeGreaterThan(0);
    expect(result.parts.every(p=>[p.x,p.y,p.z,p.width,p.depth,p.height,p.faceArea].every(Number.isFinite))).toBe(true);
  });
  it('creates a cabinet spec from a BIM furniture object',()=>{
    const fromFurniture=cabinetSpecFromFurniture({id:'W1',kind:'wardrobe',width:1.8,depth:.6,height:2.4,
      parameters:{panelThickness:.02,doorCount:3,shelfCount:4}});
    expect(fromFurniture.configuration).toBe('wardrobe');
    expect(fromFurniture.panelThickness).toBe(.02);
    expect(fromFurniture.doorCount).toBe(3);
    expect(buildCabinetAssembly(fromFurniture).parts.length).toBeGreaterThan(8);
  });
  it('rejects non-finite and impossible cabinet build-ups',()=>{
    expect(()=>buildCabinetAssembly({...spec,width:0})).toThrow();
    expect(()=>buildCabinetAssembly({...spec,shelfCount:1.5})).toThrow();
    expect(()=>buildCabinetAssembly({...spec,panelThickness:.31})).toThrow();
  });
});
