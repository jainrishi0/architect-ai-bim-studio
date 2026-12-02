import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildColumnSchedule,columnScheduleCsv} from './column-schedule';
describe('column schedule',()=>{it('reports level and quantity metrics for typed columns',()=>{const p=createEmptyProject();p.columns=[{id:'C-01',position:{x:0,y:0},shape:'rectangular',width:.3,depth:.3,height:3,rotation:0,levelId:p.levels[0].id}];expect(buildColumnSchedule(p)[0]).toMatchObject({id:'C-01',level:'Ground Floor',volume:.27});expect(columnScheduleCsv(p)).toContain('"C-01","Ground Floor","rectangular"');});});
