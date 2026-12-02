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
  it('checks roof penetration containment and rejects unsupported geometry',()=>{
    expect(validateRoofPenetration(outline,[{x:4,y:2},{x:6,y:2},{x:6,y:4},{x:4,y:4}]).valid).toBe(true);
    expect(validateRoofPenetration(outline,[{x:11,y:2},{x:13,y:2},{x:13,y:4}]).valid).toBe(false);
    expect(()=>buildMultiPlaneRoof({id:'bad',outline:[{x:0,y:0},{x:4,y:0},{x:3,y:2},{x:0,y:4}],form:'hip',ridgeAxis:'x',eaveElevation:0,pitchDegrees:30,thickness:.2})).toThrow();
  });
});
