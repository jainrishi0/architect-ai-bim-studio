import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildRailingSchedule,railingScheduleCsv} from './railing-schedule';
describe('railing schedule',()=>{it('calculates linear run and post count',()=>{const p=createEmptyProject();p.railings=[{id:'RA-1',start:{x:0,y:0},end:{x:4,y:0},height:1,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:p.levels[0].id}];expect(buildRailingSchedule(p)[0].posts).toBe(5);expect(railingScheduleCsv(p)).toContain('"RA-1","Ground Floor"');});});
