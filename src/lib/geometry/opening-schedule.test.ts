import {describe,it,expect} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildOpeningSchedule,openingScheduleCsv} from './opening-schedule';
describe('opening schedule',()=>{
 it('joins hosted opening data to the wall storey',()=>{
  const p=createEmptyProject('Schedule');const level=p.levels[0];
  p.walls.push({id:'W-01',start:{x:0,y:0},end:{x:4,y:0},thickness:.2,height:3,levelId:level.id});
  p.openings.push({id:'D-01',wallId:'W-01',kind:'door',offset:1.2,width:.9,height:2.1,sill:0});
  expect(buildOpeningSchedule(p)[0]).toMatchObject({id:'D-01',hostWallId:'W-01',level:level.name,width:.9});
  expect(openingScheduleCsv(p)).toContain('"D-01","door","W-01","Ground Floor"');
 });
 it('keeps missing-host openings visible as unassigned',()=>{
  const p=createEmptyProject();p.openings.push({id:'O-ghost',wallId:'missing',kind:'window',offset:0,width:1,height:1,sill:1});
  expect(buildOpeningSchedule(p)[0].level).toBe('Unassigned');
 });
});
