import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/types';
import { exportIfc4Step } from './ifc-step';

describe('IFC STEP semantic export', () => {
  it('writes an IFC4 STEP envelope with stable IFC GlobalIds and native element types', () => {
    const p=createEmptyProject('Studio O\'Brien');
    const level=p.levels[0].id;
    p.walls.push({id:'wall-A',start:{x:0,y:0},end:{x:4,y:0},thickness:.2,height:3,levelId:level,properties:[{name:'FireRating',value:'2 hr'}]});
    p.openings.push({id:'door-A',wallId:'wall-A',kind:'door',offset:1,width:.9,height:2.1,sill:0});
    p.columns=[{id:'column-A',position:{x:1,y:1},shape:'rectangular',width:.3,depth:.3,height:3,rotation:0,levelId:level}];
    p.beams=[{id:'beam-A',start:{x:0,y:0},end:{x:4,y:0},width:.2,depth:.3,levelId:level,elevationOffset:2.8}];
    p.stairs=[{id:'stair-A',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:level}];
    p.ramps=[{id:'ramp-A',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:level}];
    p.railings=[{id:'railing-A',start:{x:0,y:0},end:{x:3,y:0},height:1.05,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:level}];
    p.roofs=[{id:'roof-A',name:'Mono pitch',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3}],thickness:.15,pitchDegrees:20,slopeDirection:0,levelId:level,elevationOffset:3}];
    const out=exportIfc4Step(p);
    expect(out).toContain('ISO-10303-21;');
    expect(out).toContain("FILE_SCHEMA(('IFC4'))");
    expect(out).toContain('IFCWALL(');
    expect(out).toContain('IFCGEOMETRICREPRESENTATIONCONTEXT(');
    expect(out).toContain('IFCUNITASSIGNMENT(');
    expect(out).toContain('IFCRECTANGLEPROFILEDEF(');
    expect(out).toContain('IFCEXTRUDEDAREASOLID(');
    expect(out).toContain('IFCPRODUCTDEFINITIONSHAPE(');
    expect(out).toContain('IFCDOOR(');
    expect(out).toContain('IFCCOLUMN(');
    expect(out).toContain('IFCBEAM(');
    expect(out).toContain('IFCSTAIRFLIGHT(');
    expect(out).toContain('IFCRAMP(');
    expect(out).toContain('IFCRAILING(');
    expect(out).toContain('IFCROOF(');
    expect(out).toContain('IFCOPENINGELEMENT(');
    expect(out).toContain('IFCRELVOIDSELEMENT(');
    expect(out).toContain('IFCRELFILLSELEMENT(');
    expect(out).toContain('Pset_WallCommon');
    expect(out).toContain('FireRating');
    expect(out).toContain('END-ISO-10303-21;');
    expect(out.match(/IFCWALL\('([0-9A-Za-z_$]{22})'/)?.[1]).toHaveLength(22);
  });
  it('escapes STEP apostrophes and strips control characters from project strings', () => {
    const p=createEmptyProject("Owner's\nPlan");
    const out=exportIfc4Step(p);
    expect(out).toContain("'Owner''s Plan'");
    expect(out).not.toContain('Owner\'s\nPlan');
  });
});
