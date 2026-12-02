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
 it('rejects zero-length section cuts',()=>{
  const p=createEmptyProject();
  expect(()=>generateSectionSvg(p,{start:{x:1,y:1},end:{x:1,y:1}})).toThrow(/non-zero/);
 });
});
