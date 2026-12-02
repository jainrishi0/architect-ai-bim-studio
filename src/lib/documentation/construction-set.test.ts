import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generateConstructionSet} from './construction-set';

describe('multi-view construction drawing set',()=>{
  it('assembles A3 plans, sections, wall elevations, schedules and issue metadata',()=>{
    const p=createEmptyProject('Courtyard House'),level=p.levels[0].id;
    p.walls=[{id:'W-01',start:{x:0,y:0},end:{x:5,y:0},thickness:.15,height:3,levelId:level}];
    p.openings=[{id:'D-01',wallId:'W-01',kind:'door',offset:2,width:.9,height:2.1,sill:0}];
    p.rooms=[{id:'R-01',name:'Living',polygon:[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}],area:20,perimeter:18,levelId:level}];
    const result=generateConstructionSet(p,{revision:'C',status:'ISSUED FOR COORDINATION',date:'2026-12-02'});
    expect(result.pages.map(x=>x.kind)).toEqual(['cover','plan','section','section','elevation','schedule','schedule']);
    expect(result.html).toContain('@page{size:A3 landscape');
    expect(result.html).toContain('REV C');
    expect(result.html).toContain('A-101');
    expect(result.html).toContain('W-01');
    expect(result.html).toContain('D-01');
    expect(result.html).toContain('Living');
    expect(result.html).toContain('7 / 7');
    expect(result.warnings).toEqual([]);
  });
  it('reports missing wall elevations for a storey without walls',()=>{
    const result=generateConstructionSet(createEmptyProject('Empty shell'));
    expect(result.warnings).toHaveLength(1);
    expect(result.html).toContain('no walls are available');
  });
});
