import {describe,it,expect} from 'vitest';
import {createEmptyProject} from './types';
import {parseProjectJson,serializeProjectJson} from './project-io';
describe('project JSON interchange',()=>{
 it('round-trips every optional BIM collection without dropping slabs or sheets',()=>{
  const p=createEmptyProject('Exchange');p.slabs=[{id:'s',name:'S',polygon:[{x:0,y:0},{x:2,y:0},{x:2,y:2}],holes:[],thickness:.2,levelId:p.levels[0].id}];p.sheets=[{id:'sh',name:'Plan',number:'A101',paper:'A3',scale:'1:100',viewIds:[]}];p.grids=[{id:'g',name:'A',start:{x:0,y:0},end:{x:0,y:3}}];p.columns=[{id:'C-01',position:{x:1,y:1},shape:'rectangular',width:.3,depth:.3,height:3,rotation:0,levelId:p.levels[0].id}];p.beams=[{id:'B-01',start:{x:0,y:0},end:{x:4,y:0},width:.2,depth:.3,levelId:p.levels[0].id,elevationOffset:2.8}];p.stairs=[{id:'ST-01',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:p.levels[0].id}];p.ramps=[{id:'R-01',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:p.levels[0].id}];p.railings=[{id:'RA-01',start:{x:0,y:0},end:{x:3,y:0},height:1.05,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:p.levels[0].id}];p.roofs=[{id:'RF-01',name:'Roof',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3}],thickness:.15,pitchDegrees:20,slopeDirection:0,levelId:p.levels[0].id,elevationOffset:3}];
  const result=parseProjectJson(serializeProjectJson(p));expect(result.project.slabs).toEqual(p.slabs);expect(result.project.sheets).toEqual(p.sheets);expect(result.project.grids).toEqual(p.grids);expect(result.project.columns).toEqual(p.columns);expect(result.project.beams).toEqual(p.beams);expect(result.project.stairs).toEqual(p.stairs);expect(result.project.ramps).toEqual(p.ramps);expect(result.project.railings).toEqual(p.railings);expect(result.project.roofs).toEqual(p.roofs);expect(result.issues).toEqual([]);
 });
 it('normalizes missing optional collections and rejects invalid schema',()=>{
  const p=createEmptyProject();delete (p as Partial<typeof p>).slabs;
  expect(parseProjectJson(JSON.stringify(p)).project.slabs).toEqual([]);
  expect(()=>parseProjectJson('{"schemaVersion":99}')).toThrow(/Unsupported/);
  expect(()=>parseProjectJson('{broken')).toThrow(/valid JSON/);
 });
});
