import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildBeamSchedule,beamScheduleCsv} from './beam-schedule';
describe('beam schedule',()=>{it('reports span and concrete volume',()=>{const p=createEmptyProject();p.beams=[{id:'B-1',start:{x:0,y:0},end:{x:4,y:0},width:.2,depth:.3,levelId:p.levels[0].id,elevationOffset:2.8}];expect(buildBeamSchedule(p)[0].volume).toBeCloseTo(.24);expect(beamScheduleCsv(p)).toContain('"B-1","Ground Floor"');});});
