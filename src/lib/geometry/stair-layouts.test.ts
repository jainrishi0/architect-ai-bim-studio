import {describe,it,expect} from 'vitest';
import {buildMultiFlightStair,sampleCircularStairPath} from './stair-layouts';

describe('multi-flight and curved stair layout geometry',()=>{
  it('builds two coordinated flights with an intermediate landing',()=>{
    const result=buildMultiFlightStair([
      {id:'F1',path:[{x:0,y:0},{x:3,y:0}],width:1.1,rise:1.5,risers:9},
      {id:'F2',path:[{x:3.9,y:1.9},{x:.9,y:1.9}],width:1.1,rise:1.5,risers:9}
    ],[{afterFlightId:'F1',depth:.9,width:2.1}]);
    expect(result.flights).toHaveLength(2);
    expect(result.flights[0].treads).toHaveLength(9);
    expect(result.landings).toHaveLength(1);
    expect(result.totalRise).toBe(3);
    expect(result.totalRun).toBeCloseTo(6.9);
  });
  it('samples a circular stair centreline and creates individual wedge-like treads',()=>{
    const path=sampleCircularStairPath({x:0,y:0},1.5,0,Math.PI/2,12);
    expect(path).toHaveLength(13);
    const result=buildMultiFlightStair([{id:'CURVE',path,width:1,rise:2.8,risers:14}]);
    expect(result.flights[0].treads).toHaveLength(14);
    expect(result.flights[0].footprint.length).toBe(26);
    expect(result.flights[0].run).toBeCloseTo(1.5*Math.PI/2,1);
  });
  it('rejects invalid flight dimensions and unassigned landings',()=>{
    expect(()=>buildMultiFlightStair([{id:'bad',path:[{x:0,y:0},{x:1,y:0}],width:1,rise:2,risers:0}])).toThrow();
    expect(()=>buildMultiFlightStair([{id:'F',path:[{x:0,y:0},{x:1,y:0}],width:1,rise:2,risers:10}],[{afterFlightId:'X',depth:1}])).toThrow();
  });
});
