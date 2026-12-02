import {describe,it,expect} from 'vitest';
import {calculateLightingRequirement,checkCeilingCoordination,generateCeilingLightLayout,ceilingLayoutToMepDevices,type CeilingElement} from './lighting';

const room=[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}];

describe('reflected ceiling and lighting calculations',()=>{
  it('uses the lumen method to size a fixture layout',()=>{
    const result=calculateLightingRequirement(20,300,1500,.6,.8);
    expect(result.requiredFixtures).toBe(9);
    expect(result.estimatedLux).toBeGreaterThanOrEqual(300);
    const layout=generateCeilingLightLayout({roomId:'R1',roomPolygon:room,targetLux:300,fixtureLumens:1500,
      utilizationFactor:.6,maintenanceFactor:.8,fixtureWidth:.15,fixtureDepth:.15,ceilingElevation:2.8,wallOffset:.4});
    expect(layout.fixtures).toHaveLength(9);
    expect(layout.unplacedFixtures).toBe(0);
    expect(layout.fixtures.every(f=>f.elevation===2.8)).toBe(true);
  });
  it('respects non-rectangular rooms and exclusion zones',()=>{
    const result=generateCeilingLightLayout({roomId:'R2',roomPolygon:[{x:0,y:0},{x:5,y:0},{x:5,y:2},{x:2,y:2},{x:2,y:4},{x:0,y:4}],
      targetLux:200,fixtureLumens:1200,utilizationFactor:.65,maintenanceFactor:.8,fixtureWidth:.12,fixtureDepth:.12,ceilingElevation:2.7,
      obstacles:[{id:'diffuser',polygon:[{x:.5,y:.5},{x:1.2,y:.5},{x:1.2,y:1.2},{x:.5,y:1.2}]}]});
    expect(result.fixtures.every(f=>f.position.x<=5&&f.position.y<=4)).toBe(true);
  });
  it('reports overlap and undersized gaps between ceiling devices',()=>{
    const items:CeilingElement[]=[
      {id:'L1',kind:'light',position:{x:0,y:0},width:.3,depth:.3,rotation:0,elevation:2.8},
      {id:'S1',kind:'sprinkler',position:{x:.1,y:.1},width:.2,depth:.2,rotation:0,elevation:2.8},
      {id:'D1',kind:'diffuser',position:{x:.42,y:0},width:.2,depth:.2,rotation:0,elevation:2.8}
    ];
    const issues=checkCeilingCoordination(items,.2);
    expect(issues[0].code).toBe('RCP_ELEMENT_OVERLAP');
    expect(issues.some(i=>i.relatedId==='D1')).toBe(true);
  });
  it('converts a generated RCP layout into room-linked BIM lighting devices',()=>{
    const layout=generateCeilingLightLayout({roomId:'R1',roomPolygon:room,targetLux:300,fixtureLumens:1500,
      utilizationFactor:.6,maintenanceFactor:.8,fixtureWidth:.15,fixtureDepth:.15,ceilingElevation:2.8,wallOffset:.4});
    const devices=ceilingLayoutToMepDevices('R1','L1',layout);
    expect(devices).toHaveLength(layout.fixtures.length);
    expect(devices.every(item=>item.kind==='light'&&item.system==='lighting'&&item.levelId==='L1')).toBe(true);
    expect(devices[0].properties).toContainEqual({name:'RoomId',value:'R1'});
    expect(devices[0].elevation).toBe(2.8);
  });
  it('rejects invalid photometric inputs',()=>{
    expect(()=>calculateLightingRequirement(20,300,0,.6,.8)).toThrow();
  });
});
