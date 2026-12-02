import {describe,it,expect} from 'vitest';
import type {Column} from '../model/types';
import {columnArea,columnFootprint,columnVolume} from './columns';
const c:Column={id:'C1',position:{x:2,y:3},shape:'rectangular',width:.3,depth:.4,height:3,rotation:Math.PI/2,levelId:'L'};
describe('typed column geometry',()=>{
 it('rotates a rectangular column footprint around its insertion point',()=>{const p=columnFootprint(c);expect(p).toHaveLength(4);expect(p[0].x).toBeCloseTo(2.2);expect(p[0].y).toBeCloseTo(2.85);});
 it('calculates rectangular and circular column quantities',()=>{expect(columnArea(c)).toBeCloseTo(.12);expect(columnVolume(c)).toBeCloseTo(.36);expect(columnArea({...c,shape:'circular'})).toBeCloseTo(Math.PI*.15*.15);});
});
