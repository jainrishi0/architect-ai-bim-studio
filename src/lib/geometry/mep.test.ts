import { describe, expect, it } from 'vitest';
import { checkMEPCoordination, mepDeviceFootprint, mepRunFootprint, mepRunLength, mepScheduleCsv } from './mep';
import type { MEPDevice, MEPRun } from '../model/types';

const duct: MEPRun = { id:'D-1', name:'Supply duct', kind:'duct', system:'hvac',
  start:{x:0,y:0}, end:{x:4,y:0}, width:.4, height:.25, elevation:2.5, levelId:'L1' };
const pipe: MEPRun = { id:'P-1', name:'Water pipe', kind:'pipe', system:'plumbing',
  start:{x:2,y:-2}, end:{x:2,y:2}, width:.05, height:.05, diameter:.05, elevation:2.5, levelId:'L1' };
const diffuser: MEPDevice = { id:'DV-1', name:'Supply diffuser', kind:'diffuser', system:'hvac',
  position:{x:1,y:0}, width:.3, depth:.3, height:.12, elevation:2.7, rotation:0, levelId:'L1', flowRate:120 };

describe('MEP coordination and schedules', () => {
  it('rotates device envelopes around their insertion point', () => {
    const fp = mepDeviceFootprint(diffuser);
    expect(fp).toHaveLength(4);
    expect(fp.reduce((sum,p)=>sum+p.x,0)/4).toBeCloseTo(diffuser.position.x);
    expect(fp.reduce((sum,p)=>sum+p.y,0)/4).toBeCloseTo(diffuser.position.y);
    const rotated = mepDeviceFootprint({...diffuser,rotation:Math.PI/2});
    expect(Math.abs(rotated[1].x-rotated[0].x)).toBeCloseTo(0);
    expect(Math.abs(rotated[1].y-rotated[0].y)).toBeCloseTo(diffuser.width);
  });
  it('builds a centred plan footprint and computes run length', () => {
    expect(mepRunLength(duct)).toBe(4);
    expect(mepRunFootprint(duct)).toEqual([
      {x:0,y:.2},{x:4,y:.2},{x:4,y:-.2},{x:0,y:-.2}
    ]);
  });
  it('does not treat separated collinear service runs as a clash', () => {
    const separated={...duct,id:'D-2',start:{x:5,y:0},end:{x:9,y:0}};
    expect(checkMEPCoordination([], [duct,separated])).toEqual([]);
    const touching={...duct,id:'D-3',start:{x:4,y:0},end:{x:8,y:0}};
    expect(checkMEPCoordination([], [duct,touching]).some(issue=>issue.code==='MEP_RUN_CROSSING')).toBe(true);
  });
  it('detects service crossings and equipment-to-run clearance conflicts', () => {
    const issues = checkMEPCoordination([diffuser], [duct, pipe], .05);
    expect(issues.some(issue => issue.code === 'MEP_RUN_CROSSING')).toBe(true);
    expect(issues.some(issue => issue.code === 'MEP_DEVICE_RUN_CLEARANCE')).toBe(true);
  });
  it('exports one CSV row per device or run and escapes names', () => {
    const csv = mepScheduleCsv([{...diffuser, name:'Diffuser, "North"'}], [duct]);
    expect(csv.split('\n')).toHaveLength(3);
    expect(csv).toContain('"Diffuser, ""North"""');
    expect(csv).toContain('"4"');
  });
  it('rejects invalid footprint inputs and clearance settings', () => {
    expect(() => mepRunFootprint({...duct, end:duct.start})).toThrow();
    expect(() => checkMEPCoordination([], [], -1)).toThrow();
  });
});
