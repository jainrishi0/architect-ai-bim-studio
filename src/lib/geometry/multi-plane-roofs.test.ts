import {describe,it,expect} from 'vitest';
import {buildMultiPlaneRoof,validateRoofPenetration} from './multi-plane-roofs';

const outline=[{x:0,y:0},{x:12,y:0},{x:12,y:8},{x:0,y:8}];

describe('multi-plane roof surfaces',()=>{
  it('creates two gable slopes with a continuous ridge',()=>{
    const roof=buildMultiPlaneRoof({id:'G1',outline,form:'gable',ridgeAxis:'x',eaveElevation:3,pitchDegrees:30,thickness:.18});
    expect(roof.planes).toHaveLength(2);
    expect(roof.ridgeLength).toBe(12);
    expect(roof.planes.every(p=>p.area>0)).toBe(true);
    expect(roof.slopedArea).toBeCloseTo(2*12*4/Math.cos(Math.PI/6));
    expect(roof.approximateVolume).toBeCloseTo(roof.slopedArea*.18);
  });
  it('creates four hip planes and handles a square pyramidal roof',()=>{
    const hip=buildMultiPlaneRoof({id:'H1',outline,form:'hip',ridgeAxis:'x',eaveElevation:3,pitchDegrees:25,thickness:.16});
    expect(hip.planes).toHaveLength(4);
    expect(hip.ridgeLength).toBe(4);
    const square=buildMultiPlaneRoof({id:'H2',outline:[{x:0,y:0},{x:6,y:0},{x:6,y:6},{x:0,y:6}],form:'hip',ridgeAxis:'x',eaveElevation:3,pitchDegrees:30,thickness:.16});
    expect(square.planes).toHaveLength(4);
    expect(square.ridgeLength).toBe(0);
  });
  it('supports rotated rectangular footprints and containment in local roof axes',()=>{
    const angle=Math.PI/4,axisU={x:Math.cos(angle),y:Math.sin(angle)},axisV={x:-Math.sin(angle),y:Math.cos(angle)};
    const point=(u:number,v:number)=>({x:2+axisU.x*u+axisV.x*v,y:3+axisU.y*u+axisV.y*v});
    const rotated=[point(0,0),point(10,0),point(10,6),point(0,6)];
    const roof=buildMultiPlaneRoof({id:'ROT',outline:rotated,form:'gable',ridgeAxis:'x',eaveElevation:2.8,pitchDegrees:25,thickness:.18});
    expect(roof.planes).toHaveLength(2);
    expect(roof.ridgeLength).toBeCloseTo(10);
    expect(validateRoofPenetration(rotated,[point(2,2),point(4,2),point(4,4),point(2,4)]).valid).toBe(true);
    expect(validateRoofPenetration(rotated,[{x:11,y:3},{x:12,y:3},{x:12,y:4}]).valid).toBe(false);
  });
  it('checks roof penetration containment and rejects unsupported geometry',()=>{
    expect(validateRoofPenetration(outline,[{x:4,y:2},{x:6,y:2},{x:6,y:4},{x:4,y:4}]).valid).toBe(true);
    expect(validateRoofPenetration(outline,[{x:11,y:2},{x:13,y:2},{x:13,y:4}]).valid).toBe(false);
    expect(()=>buildMultiPlaneRoof({id:'bad',outline:[{x:0,y:0},{x:4,y:0},{x:3,y:2},{x:0,y:4}],form:'hip',ridgeAxis:'x',eaveElevation:0,pitchDegrees:30,thickness:.2})).toThrow();
  });
});
