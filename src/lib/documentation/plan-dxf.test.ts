import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generatePlanDxf} from './plan-dxf';
describe('DXF plan export',()=>{
 it('writes a valid R12 document with model entities and millimetre units',()=>{
  const p=createEmptyProject('CAD'),level=p.levels[0].id;
  p.walls=[{id:'w',start:{x:0,y:0},end:{x:3,y:0},thickness:.15,height:3,levelId:level}];
  const dxf=generatePlanDxf(p);
  expect(dxf).toContain('AC1009');expect(dxf).toContain('$INSUNITS\n70\n4');
  expect(dxf).toContain('WALLS');expect(dxf.endsWith('0\nEOF\n')).toBe(true);
 });
});
