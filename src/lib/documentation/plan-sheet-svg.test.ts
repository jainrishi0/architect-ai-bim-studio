import {describe,expect,it} from 'vitest';
import {createEmptyProject} from '../model/types';
import {generatePlanSheetSvg} from './plan-sheet-svg';
describe('plan sheet SVG',()=>{
 it('composes a paper-size sheet and title block with fitted scale',()=>{
  const p=createEmptyProject('Residential concept');
  const sheet={id:'s',name:'Ground floor plan',number:'A-101',paper:'A3' as const,scale:'1:100',viewIds:[]};
  const svg=generatePlanSheetSvg(p,sheet);
  expect(svg).toContain('width="297mm" height="420mm"');expect(svg).toContain('A-101');expect(svg).toContain('PLAN DRAWING');
 });
});
