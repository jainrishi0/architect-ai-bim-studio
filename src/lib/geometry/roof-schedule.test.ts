import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildRoofSchedule,roofScheduleCsv} from './roof-schedule';
describe('roof schedule',()=>{it('reports plan/slope area and volume',()=>{const p=createEmptyProject();p.roofs=[{id:'RF-1',name:'Lean-to',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],thickness:.15,pitchDegrees:30,slopeDirection:0,levelId:p.levels[0].id,elevationOffset:3}];expect(buildRoofSchedule(p)[0].planArea).toBe(12);expect(buildRoofSchedule(p)[0].slopedArea).toBeCloseTo(13.8564,3);expect(roofScheduleCsv(p)).toContain('"RF-1","Ground Floor"');});});
