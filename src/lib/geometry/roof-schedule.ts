import type {Project,Roof} from '../model/types';
import {roofPlanArea,roofSlopedArea,roofVolume,roofPitchRatio} from './roofs';
import {formatLength} from './length-format';
export interface RoofScheduleRow{id:string;level:string;pitch:number;slopeRatio:number;planArea:number;slopedArea:number;thickness:number;volume:number;}
export function buildRoofSchedule(project:Project):RoofScheduleRow[]{return(project.roofs??[]).map(r=>({id:r.id,level:project.levels.find(l=>l.id===r.levelId)?.name??'Unassigned',pitch:r.pitchDegrees,slopeRatio:roofPitchRatio(r),planArea:roofPlanArea(r),slopedArea:roofSlopedArea(r),thickness:r.thickness,volume:roofVolume(r)}));}
export function roofScheduleCsv(project:Project):string{const rows=[['Mark','Storey','Pitch degrees','Pitch 1:n','Plan area m2','Sloped area m2','Thickness','Volume m3'],...buildRoofSchedule(project).map(r=>[r.id,r.level,r.pitch.toFixed(1),Number.isFinite(r.slopeRatio)?r.slopeRatio.toFixed(2):'Flat',r.planArea.toFixed(2),r.slopedArea.toFixed(2),formatLength(r.thickness,project.units,3),r.volume.toFixed(3)])];return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');}
