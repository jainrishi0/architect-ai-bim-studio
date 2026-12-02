import {describe,expect,it} from 'vitest';
import {snapToWallGeometry} from './snapping';
import type {Wall} from '../model/types';
const wall:Wall={id:'w',start:{x:0,y:0},end:{x:4,y:0},thickness:.15,height:3,levelId:'L'};
describe('model-aware snapping',()=>{
 it('prefers an exact endpoint when cursor is within tolerance',()=>expect(snapToWallGeometry({x:4.05,y:.02},[wall])).toEqual({x:4,y:0}));
 it('projects onto a wall centerline for tee alignment',()=>expect(snapToWallGeometry({x:2.03,y:.04},[wall])).toEqual({x:2.03,y:0}));
 it('returns null outside tolerance',()=>expect(snapToWallGeometry({x:2,y:.3},[wall])).toBeNull());
 it('does not snap against another storey when caller filters by level',()=>expect(snapToWallGeometry({x:4.02,y:0},[{...wall,levelId:'upper'}],.1)).toEqual({x:4,y:0}));
});
