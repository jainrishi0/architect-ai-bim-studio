import type {DrawingSheet,Project} from '../model/types';
import {generatePlanSvg} from './plan-svg';

const sizes:Record<Exclude<DrawingSheet['paper'],'custom'>,{w:number;h:number}>={A0:{w:841,h:1189},A1:{w:594,h:841},A2:{w:420,h:594},A3:{w:297,h:420},A4:{w:210,h:297}};
const esc=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

/** Creates a printable vector sheet and fits the model plan without silently claiming a larger scale. */
export function generatePlanSheetSvg(project:Project,sheet:DrawingSheet):string {
 const paper=sheet.paper==='custom'?{w:297,h:420}:sizes[sheet.paper];
 const margin=10,titleHeight=35,frameW=paper.w-margin*2,frameH=paper.h-margin*2-titleHeight;
 const plan=generatePlanSvg(project),match=plan.match(/viewBox="0 0 ([\d.eE+-]+) ([\d.eE+-]+)"/);
 const modelW=match?Number(match[1]):4,modelH=match?Number(match[2]):3;
 const requested=Number(sheet.scale.match(/1\s*:\s*(\d+)/)?.[1]??100);
 const actual=Math.max(requested,modelW*1000/frameW,modelH*1000/frameH);
 const drawingW=modelW*1000/actual,drawingH=modelH*1000/actual;
 const x=margin+(frameW-drawingW)/2,y=margin+(frameH-drawingH)/2;
 const contents=plan.slice(plan.indexOf('>')+1,plan.lastIndexOf('</svg>'));
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+paper.w+'mm" height="'+paper.h+'mm" viewBox="0 0 '+paper.w+' '+paper.h+'">'];
 out.push('<rect width="'+paper.w+'" height="'+paper.h+'" fill="white"/>');
 out.push('<rect x="'+margin+'" y="'+margin+'" width="'+frameW+'" height="'+frameH+'" fill="none" stroke="#222" stroke-width=".35"/>');
 out.push('<svg x="'+x+'" y="'+y+'" width="'+drawingW+'" height="'+drawingH+'" viewBox="0 0 '+modelW+' '+modelH+'" preserveAspectRatio="xMidYMid meet">'+contents+'</svg>');
 out.push('<line x1="'+margin+'" y1="'+(paper.h-titleHeight-margin)+'" x2="'+(paper.w-margin)+'" y2="'+(paper.h-titleHeight-margin)+'" stroke="#222" stroke-width=".35"/>');
 out.push('<text x="'+(margin+3)+'" y="'+(paper.h-margin-23)+'" font-size="5" fill="#333">'+esc(project.name)+' | '+esc(sheet.name)+'</text>');
 out.push('<text x="'+(margin+3)+'" y="'+(paper.h-margin-14)+'" font-size="4" fill="#555">PLAN DRAWING · FIT SCALE 1:'+Math.ceil(actual)+'</text>');
 out.push('<text x="'+(paper.w-margin-3)+'" y="'+(paper.h-margin-14)+'" text-anchor="end" font-size="5" fill="#333">'+esc(sheet.number)+'</text></svg>');
 return out.join('\n');
}
