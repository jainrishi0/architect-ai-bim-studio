import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildStairSchedule,stairScheduleCsv} from './stair-schedule';
describe('stair schedule',()=>{it('reports rise/riser and plan metrics',()=>{const p=createEmptyProject();p.stairs=[{id:'ST-1',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:p.levels[0].id}];expect(buildStairSchedule(p)[0]).toMatchObject({risers:16,tread:.1875});expect(buildStairSchedule(p)[0].planArea).toBeCloseTo(3.6);expect(stairScheduleCsv(p)).toContain('"ST-1","Ground Floor"');});});
