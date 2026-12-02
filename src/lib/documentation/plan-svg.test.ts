import { describe,expect,it } from 'vitest';
import { createEmptyProject } from '../model/types';
import { generatePlanSvg } from './plan-svg';

describe('plan SVG export',()=>{
  it('produces a complete vector document and escapes project metadata',()=>{
    const p=createEmptyProject('<Project & plan>');
    const svg=generatePlanSvg(p);
    expect(svg.startsWith('<svg xmlns=')).toBe(true);
    expect(svg).toContain('&lt;Project &amp; plan&gt;');
    expect(svg.endsWith('</svg>')).toBe(true);
  });
  it('draws model walls and room labels from their data',()=>{
    const p=createEmptyProject('Example'),level=p.levels[0].id;
    p.walls.push({id:'w',start:{x:0,y:0},end:{x:4,y:0},thickness:.15,height:3,levelId:level});
    p.rooms.push({id:'r',name:'Living',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],area:12,perimeter:14,levelId:level});
    p.slabs=[{id:'s',name:'Floor',polygon:[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}],thickness:.15,levelId:level}];
    const svg=generatePlanSvg(p);
    expect(svg).toContain('fill-opacity=".55"');
    expect(svg).toContain('stroke-width="0.15"');
    expect(svg).toContain('Living - 12.00 m2');
  });
});
