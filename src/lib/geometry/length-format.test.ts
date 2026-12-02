import {describe,expect,it} from 'vitest';
import {convertLengthFromMetres,formatLength} from './length-format';

describe('project length display units',()=>{
  it('converts model metre values to configured display units',()=>{
    expect(convertLengthFromMetres(1,'mm')).toBe(1000);
    expect(convertLengthFromMetres(1,'cm')).toBe(100);
    expect(convertLengthFromMetres(1,'ft')).toBeCloseTo(3.28084);
    expect(convertLengthFromMetres(1,'in')).toBeCloseTo(39.3701);
  });
  it('formats values with unit suffix and bounded precision',()=>{
    expect(formatLength(2.4,'mm',0)).toBe('2400 mm');
    expect(formatLength(1.25,'m',2)).toBe('1.25 m');
    expect(formatLength(NaN,'cm')).toBe('0.00 cm');
  });
});
