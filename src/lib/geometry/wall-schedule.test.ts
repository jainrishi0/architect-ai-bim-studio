import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {buildWallSchedule} from './wall-schedule';

describe('wall schedule',()=>{
  it('calculates gross and net wall area and resolves linked BIM data',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    p.wallAssemblies=[{id:'a',name:'Masonry',category:'wall',layers:[]}];
    p.finishes=[{id:'f',name:'Paint',category:'wall',colorHex:'#ffffff',unit:'m²'}];
    p.walls=[{id:'w',start:{x:0,y:0},end:{x:5,y:0},thickness:.2,height:3,levelId:level,assemblyId:'a',finishId:'f'}];
    p.openings=[{id:'d',wallId:'w',kind:'door',offset:1,width:1,height:2,sill:0}];
    expect(buildWallSchedule(p)[0]).toMatchObject({length:5,grossArea:15,openingArea:2,netArea:13,assembly:'Masonry',finish:'Paint'});
  });
});
