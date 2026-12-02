import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generateWallElevationSvg} from './wall-elevation-svg';
describe('wall elevation SVG',()=>{
 it('renders host openings, assembly metadata and project units',()=>{
  const p=createEmptyProject('A'),level=p.levels[0].id;
  p.walls=[{id:'w',start:{x:0,y:0},end:{x:4,y:0},thickness:.15,height:3,levelId:level}];
  p.openings=[{id:'d',wallId:'w',kind:'door',offset:1,width:1,height:2.1,sill:0}];
  const svg=generateWallElevationSvg(p,'w');
  expect(svg).toContain('DOOR');expect(svg).toContain('3000.00 mm');expect(svg.endsWith('</svg>')).toBe(true);
 });
 it('fails clearly when wall id is missing',()=>expect(()=>generateWallElevationSvg(createEmptyProject(),'missing')).toThrow('Wall was not found'));
});
