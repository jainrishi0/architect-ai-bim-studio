import { describe, expect, it } from 'vitest';
import { createEmptyProject } from '../model/types';
import { buildAssemblyTakeoff } from './assembly-takeoff';

describe('layered wall assembly takeoff',()=>{
  it('aggregates net wall area, deducts hosted openings and calculates layer volume',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    p.wallAssemblies=[{id:'a',name:'External wall',category:'wall',layers:[{id:'l1',name:'Brick',material:'Clay brick',thickness:.2,function:'structure'}]}];
    p.walls=[{id:'w1',start:{x:0,y:0},end:{x:4,y:0},thickness:.2,height:3,levelId:level,assemblyId:'a'}];
    p.openings=[{id:'o1',wallId:'w1',kind:'door',offset:1,width:1,height:2,sill:0}];
    const rows=buildAssemblyTakeoff(p);
    expect(rows).toHaveLength(1);expect(rows[0].netArea).toBe(10);expect(rows[0].volume).toBeCloseTo(2);
  });
  it('ignores walls without an assigned assembly',()=>{
    const p=createEmptyProject();expect(buildAssemblyTakeoff(p)).toEqual([]);
  });
});
