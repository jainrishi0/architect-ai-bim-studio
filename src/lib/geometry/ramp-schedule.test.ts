import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildRampSchedule,rampScheduleCsv} from './ramp-schedule';
describe('ramp schedule',()=>{it('reports 1:12 accessibility target and quantities',()=>{const p=createEmptyProject();p.ramps=[{id:'R-01',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:p.levels[0].id}];expect(buildRampSchedule(p)[0].withinOneInTwelve).toBe(true);expect(buildRampSchedule(p)[0].slopeRatio).toBe(12);expect(rampScheduleCsv(p)).toContain('"R-01","Ground Floor"');});});
