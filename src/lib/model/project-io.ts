import type {Project} from './types';
import {migrateProjectData} from './migrations';
import {validateProject,type ModelIssue} from './validate';
export interface ProjectImportResult {project:Project;issues:ModelIssue[];}
/** Serialize the complete canonical model, including all optional BIM collections. */
export function serializeProjectJson(project:Project):string {
 return JSON.stringify(project,null,2);
}
/** Parse, normalize legacy optional fields and return validation findings for review. */
export function parseProjectJson(text:string):ProjectImportResult {
 let raw:unknown;try{raw=JSON.parse(text);}catch{throw new Error('File is not valid JSON.');}
 const project=migrateProjectData(raw);if(!project)throw new Error('Unsupported project schema or invalid project structure.');
 return {project,issues:validateProject(project)};
}
