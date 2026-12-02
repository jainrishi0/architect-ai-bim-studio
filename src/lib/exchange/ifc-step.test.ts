import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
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
    p.mepDevices=[{id:'device-A',name:'Supply diffuser',kind:'diffuser',system:'hvac',position:{x:1,y:1},width:.3,depth:.3,height:.12,elevation:2.7,rotation:0,levelId:level,flowRate:120}];
    p.mepRuns=[{id:'run-A',name:'Supply duct',kind:'duct',system:'hvac',start:{x:0,y:0},end:{x:4,y:0},width:.4,height:.25,elevation:2.5,levelId:level}];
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
    expect(out).toContain('IFCBUILDINGELEMENTPROXY(');
    expect(out).toContain('MEP device / hvac / diffuser');
    expect(out).toContain('MEP run / hvac / duct');
    expect(out).toContain('Pset_DistributionElementCommon');
    expect(out).toContain('Pset_DistributionFlowElementCommon');
    expect(out).toContain('IFCOPENINGELEMENT(');
    expect(out).toContain('IFCRELVOIDSELEMENT(');
    expect(out).toContain('IFCRELFILLSELEMENT(');
    expect(out).toContain('IFCLABEL(\'single-plane\')');
    expect(out).toContain('IFCREAL(0.9)');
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
  it('exports provisional geometry coverage for slabs, spaces, furniture and all new element families', () => {
    const p=createEmptyProject('Coordination sample');
    const level=p.levels[0].id;
    p.slabs=[{id:'slab-A',name:'Ground slab',polygon:[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}],
      holes:[[{x:2,y:1},{x:3,y:1},{x:3,y:2},{x:2,y:2}]],thickness:.18,levelId:level}];
    p.rooms=[{id:'room-A',name:'Living',polygon:[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}],area:24,perimeter:20,levelId:level}];
    p.furniture=[{id:'furniture-A',kind:'wardrobe',position:{x:1,y:1},rotation:0,width:1.8,depth:.6,height:2.4,levelId:level,
      parameters:{doorCount:3,drawerCount:2,shelfCount:4}}];
    p.stairs=[{id:'stair-A',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:level}];
    p.ramps=[{id:'ramp-A',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:level}];
    p.railings=[{id:'rail-A',start:{x:0,y:0},end:{x:3,y:0},height:1.05,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:level}];
    p.mepDevices=[{id:'device-fixture',name:'AHU',kind:'ahu',system:'hvac',position:{x:1,y:1},width:1.2,depth:.8,height:1.8,elevation:.3,rotation:0,levelId:level}];
    p.mepRuns=[{id:'run-fixture',name:'Duct',kind:'duct',system:'hvac',start:{x:0,y:0},end:{x:6,y:0},width:.4,height:.25,elevation:2.5,levelId:level}];
    p.roofs=[{id:'roof-A',name:'Gable',polygon:[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}],
      thickness:.15,pitchDegrees:25,slopeDirection:0,levelId:level,elevationOffset:3,form:'gable',ridgeAxis:'x',overhang:.25}];
    const out=exportIfc4Step(p);
    writeFileSync('ifc-validation-fixture.ifc',out,'utf8');
    expect(out).toContain('IFCSLAB(');
    expect(out).toContain('IFCARBITRARYCLOSEDPROFILEDEF(');
    expect(out).toContain('IFCARBITRARYPROFILEDEFWITHVOIDS(');
    expect(out).toContain('IFCSPACE(');
    expect(out).toContain('IFCFURNISHINGELEMENT(');
    expect(out).toContain('IFCSTAIRFLIGHT(');
    expect(out).toContain('IFCRAMP(');
    expect(out).toContain('IFCRAILING(');
    expect(out).toContain('IFCTRIANGULATEDFACESET(');
    expect(out).toContain('IFCEXTRUDEDAREASOLID(');
  });

});
