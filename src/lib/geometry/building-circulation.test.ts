import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {deriveRoomPortals,routeBuildingCirculation} from './building-circulation';

describe('building-wide circulation routing',()=>{
  function adjacentRooms(){
    const p=createEmptyProject('Two rooms'),level=p.levels[0].id;
    p.walls=[{id:'W-1',start:{x:5,y:0},end:{x:5,y:4},thickness:.15,height:3,levelId:level}];
    p.openings=[{id:'D-1',wallId:'W-1',kind:'door',offset:2,width:1,height:2.1,sill:0}];
    p.rooms=[
      {id:'R-1',name:'Living',polygon:[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}],area:20,perimeter:18,levelId:level},
      {id:'R-2',name:'Dining',polygon:[{x:5,y:0},{x:10,y:0},{x:10,y:4},{x:5,y:4}],area:20,perimeter:18,levelId:level}
    ];
    return p;
  }
  it('discovers a hosted doorway between adjacent room polygons',()=>{
    const p=adjacentRooms(),portals=deriveRoomPortals(p,.9,.35);
    expect(portals).toHaveLength(1);
    expect(portals[0].roomAId).not.toBe(portals[0].roomBId);
    expect(portals[0].clearWidth).toBe(1);
  });
  it('routes from the first room to the second through a door portal',()=>{
    const p=adjacentRooms();
    const result=routeBuildingCirculation(p,{startRoomId:'R-1',endRoomId:'R-2',
      start:{x:2,y:2},end:{x:8,y:2},clearWidth:.8,cellSize:.1});
    expect(result.status).toBe('routed');
    expect(result.roomIds).toHaveLength(2);
    expect(result.doorIds).toEqual(['D-1']);
    expect(result.points.some(point=>Math.abs(point.x-5)<1e-6&&Math.abs(point.y-2)<1e-6)).toBe(true);
    expect(result.length).toBeGreaterThan(6);
  });
  it('blocks routes with no door connection and reports cross-storey transitions',()=>{
    const p=adjacentRooms();p.openings=[];
    expect(routeBuildingCirculation(p,{startRoomId:'R-1',endRoomId:'R-2',start:{x:2,y:2},end:{x:8,y:2},clearWidth:.8}).status).toBe('blocked');
    const upper={...p.levels[0],id:'L2',name:'Upper',elevation:3};p.levels.push(upper);
    p.rooms[1].levelId=upper.id;
    expect(routeBuildingCirculation(p,{startRoomId:'R-1',endRoomId:'R-2',start:{x:2,y:2},end:{x:8,y:2},clearWidth:.8}).reason).toContain('Cross-storey');
  });
});
