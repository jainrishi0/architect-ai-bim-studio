import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generateSectionSvg} from './section-svg';
describe('section vector generation',()=>{
 it('projects intersected walls and level datum into section output',()=>{
  const p=createEmptyProject('Test section'),level=p.levels[0].id;
  p.walls.push({id:'wall-cut',start:{x:2,y:-1},end:{x:2,y:1},thickness:.2,height:3,levelId:level});
  const svg=generateSectionSvg(p,{start:{x:0,y:0},end:{x:4,y:0},name:'A-A'});
  expect(svg).toContain('Section');
  expect(svg).toContain('wall-cut');
  expect(svg).toContain('Ground Floor');
  expect(svg).toContain('<rect');
 });
 it('cuts a slab profile while preserving a stairwell void gap',()=>{
  const p=createEmptyProject('Slab section'),level=p.levels[0].id;
  p.slabs=[{id:'slab-cut',name:'Floor plate',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],holes:[[{x:1,y:1},{x:3,y:1},{x:3,y:2},{x:1,y:2}]],thickness:.2,levelId:level}];
  const svg=generateSectionSvg(p,{start:{x:0,y:1.5},end:{x:4,y:1.5}});
  expect((svg.match(/fill="#c5bcae"/g)??[]).length).toBe(2);
 });
 it('rejects zero-length section cuts',()=>{
  const p=createEmptyProject();
  expect(()=>generateSectionSvg(p,{start:{x:1,y:1},end:{x:1,y:1}})).toThrow(/non-zero/);
 });
});
