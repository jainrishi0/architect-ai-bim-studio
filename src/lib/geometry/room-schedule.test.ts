import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildRoomSchedule} from './room-schedule';
describe('room schedule',()=>{
 it('resolves room level and assigned finish names',()=>{
  const p=createEmptyProject(),level=p.levels[0].id;
  p.finishes=[{id:'f',name:'Oak flooring',category:'floor',colorHex:'#fff',unit:'m²'}];
  p.rooms=[{id:'r',name:'Living',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3}],area:6,perimeter:11,levelId:level,floorFinishId:'f'}];
  expect(buildRoomSchedule(p)[0]).toMatchObject({name:'Living',level:'Ground Floor',area:6,floorFinish:'Oak flooring',ceilingFinish:'Unassigned'});
 });
});
