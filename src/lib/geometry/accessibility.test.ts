import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {checkAccessibleRoute,checkTurningSpace,evaluateProjectAccessibility,planAccessibleRoute,type AccessibilityRuleSet} from './accessibility';
import {routeCirculation} from './circulation';

const rules:AccessibilityRuleSet={minimumDoorClearWidth:.9,minimumRouteClearWidth:1.2,minimumTreadDepth:.28,
 maximumRiserHeight:.18,maximumRampSlope:1/12,maximumRampRiseBetweenLandings:.75,turningCircleDiameter:1.5};

describe('configurable accessibility screening',()=>{
  it('flags door, stair and ramp conditions against a supplied profile',()=>{
    const project=createEmptyProject();
    const level=project.levels[0].id;
    project.openings.push({id:'D1',wallId:'W1',kind:'door',offset:0,width:.8,height:2.1,sill:0});
    project.stairs=[{id:'S1',position:{x:0,y:0},width:1,run:2.4,rise:3,risers:14,rotation:0,levelId:level}];
    project.ramps=[{id:'R1',position:{x:0,y:0},width:1.2,run:5,rise:.4,thickness:.15,rotation:0,levelId:level}];
    const issues=evaluateProjectAccessibility(project,rules);
    expect(issues.map(i=>i.code)).toEqual(expect.arrayContaining(['ACCESS_DOOR_CLEAR_WIDTH','ACCESS_STAIR_RISER','ACCESS_STAIR_TREAD']));
    expect(issues.some(i=>i.code==='ACCESS_RAMP_SLOPE')).toBe(false);
  });
  it('checks a turning circle inside a room against obstacles',()=>{
    const boundary=[{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}];
    expect(checkTurningSpace({x:2,y:2},boundary,[],1.5).fits).toBe(true);
    expect(checkTurningSpace({x:2,y:2},boundary,[{id:'cabinet',polygon:[{x:2.4,y:1.5},{x:3,y:1.5},{x:3,y:2.5},{x:2.4,y:2.5}]}],1.5).fits).toBe(false);
  });
  it('plans at least the configured route width and reports blocked corridors',()=>{
    const options={start:{x:.5,y:2},end:{x:5.5,y:2},clearWidth:.9,cellSize:.1,
      boundary:[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}]};
    const result=planAccessibleRoute(options,rules);
    expect(result.route.status).toBe('routed');
    expect(result.route.clearWidth).toBe(1.2);
    expect(checkAccessibleRoute(routeCirculation({...options,clearWidth:.8}),rules)[0].code).toBe('ACCESS_ROUTE_TOO_NARROW');
  });
});
