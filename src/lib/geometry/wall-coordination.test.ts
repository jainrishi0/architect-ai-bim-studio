import {describe,expect,it} from 'vitest';
import {detectWallJunctions} from './wall-coordination';
import type {Wall} from '../model/types';
const wall=(id:string,start:{x:number;y:number},end:{x:number;y:number}):Wall=>({id,start,end,thickness:.15,height:3,levelId:'L'});
describe('wall junction coordination',()=>{
 it('classifies endpoint corners, tees and crossings',()=>{
  expect(detectWallJunctions([wall('a',{x:0,y:0},{x:2,y:0}),wall('b',{x:2,y:0},{x:2,y:2})])[0].kind).toBe('L');
  expect(detectWallJunctions([wall('a',{x:0,y:0},{x:2,y:0}),wall('b',{x:1,y:0},{x:1,y:2})])[0].kind).toBe('T');
  expect(detectWallJunctions([wall('a',{x:0,y:0},{x:2,y:2}),wall('b',{x:0,y:2},{x:2,y:0})])[0].kind).toBe('X');
 });
 it('flags small unsnapped endpoint gaps but ignores different levels',()=>{
  const a=wall('a',{x:0,y:0},{x:2,y:0}),b=wall('b',{x:2.05,y:0},{x:2.05,y:2});
  expect(detectWallJunctions([a,b])[0].kind).toBe('near-miss');
  expect(detectWallJunctions([a,{...b,levelId:'upper'}])).toEqual([]);
 });
});
