import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generateSectionSvg} from './section-svg';
describe('section vector generation',()=>{
 it('projects intersected walls and level datum into section output',()=>{
  const p=createEmptyProject('Test section'),level=p.levels[0].id;
  p.walls.push({id:'wall-cut',start:{x:2,y:-1},end:{x:2,y:1},thickness:.2,height:3,levelId:level});
  const svg=generateSectionSvg(p,{start:{x:0,y:0},end:{x:4,y:0},name:'A-A'});
  expect(svg).toContain('A-A');
  expect(svg).toContain('wall-cut');
  expect(svg).toContain('Ground Floor');
  expect(svg).toContain('<rect');
 });
 it('shows roof profile and thickness where section crosses roof polygon',()=>{const p=createEmptyProject('Roof section'),level=p.levels[0].id;p.roofs=[{id:'roof-cut',name:'Mono pitch',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],thickness:.15,pitchDegrees:20,slopeDirection:0,levelId:level,elevationOffset:3}];const svg=generateSectionSvg(p,{start:{x:0,y:1},end:{x:4,y:1},name:'R-S'});expect(svg).toContain('roof-cut');expect(svg).toContain('fill="#8b8d9c"');});
 it('shows railing elevation rails and posts in a parallel section',()=>{const p=createEmptyProject('Railing section'),level=p.levels[0].id;p.railings=[{id:'rail-cut',start:{x:0,y:0},end:{x:3,y:0},height:1.05,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:level}];const svg=generateSectionSvg(p,{start:{x:0,y:.025},end:{x:4,y:.025},name:'R-A'});expect(svg).toContain('stroke="#b79a6a"');expect(svg).toContain('stroke="#8c744f"');});
 it('shows a ramp slope profile when the section follows its run',()=>{const p=createEmptyProject('Ramp section'),level=p.levels[0].id;p.ramps=[{id:'ramp-cut',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:level}];const svg=generateSectionSvg(p,{start:{x:0,y:.6},end:{x:4,y:.6},name:'R-R'});expect(svg).toContain('ramp-cut');expect(svg).toContain('slope 8.3%');});
 it('shows a stair profile when the section follows its run',()=>{const p=createEmptyProject('Stair section'),level=p.levels[0].id;p.stairs=[{id:'stair-cut',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:level}];const svg=generateSectionSvg(p,{start:{x:0,y:.6},end:{x:4,y:.6},name:'S-S'});expect(svg).toContain('stair-cut · 1 flights');expect(svg).toContain('stroke="#766b58"');expect((svg.match(/<line /g)??[]).length).toBeGreaterThan(16);});
 it('shows beam section depth and cut width at the intersected station',()=>{
  const p=createEmptyProject('Beam section'),level=p.levels[0].id;
  p.beams=[{id:'beam-cut',start:{x:2,y:-2},end:{x:2,y:2},width:.25,depth:.4,levelId:level,elevationOffset:2.6}];
  const svg=generateSectionSvg(p,{start:{x:0,y:0},end:{x:4,y:0},name:'B-B'});
  expect(svg).toContain('beam-cut');expect(svg).toContain('fill="#a9a7a1"');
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
