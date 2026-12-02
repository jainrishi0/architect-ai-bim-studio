import {describe,it,expect} from 'vitest';
import {routeCirculation} from './circulation';

describe('clear-width circulation routing',()=>{
  it('routes around a blocking central obstacle',()=>{
    const route=routeCirculation({start:{x:0.5,y:2},end:{x:5.5,y:2},clearWidth:0.9,cellSize:0.1,
      boundary:[{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}],
      obstacles:[{id:'island',polygon:[{x:2,y:1},{x:4,y:1},{x:4,y:3},{x:2,y:3}]}]});
    expect(route.status).toBe('routed');
    expect(route.length).toBeGreaterThan(5);
    expect(route.points.length).toBeGreaterThan(2);
    expect(route.clearWidth).toBe(.9);
  });
  it('returns blocked when a required corridor cannot fit',()=>{
    const route=routeCirculation({start:{x:0.5,y:1},end:{x:4.5,y:1},clearWidth:1,cellSize:.05,
      boundary:[{x:0,y:0},{x:5,y:0},{x:5,y:2},{x:0,y:2}],
      obstacles:[{id:'wall-block',polygon:[{x:2.2,y:0},{x:2.8,y:0},{x:2.8,y:2},{x:2.2,y:2}]}]});
    expect(route.status).toBe('blocked');
  });
  it('rejects invalid resolution and oversized searches',()=>{
    expect(()=>routeCirculation({start:{x:0,y:0},end:{x:1,y:1},clearWidth:0,cellSize:.1})).toThrow();
    expect(()=>routeCirculation({start:{x:0,y:0},end:{x:100,y:100},clearWidth:1,cellSize:.001,maxCells:100})).toThrow();
  });
});
