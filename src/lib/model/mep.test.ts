import {describe,it,expect} from 'vitest';
import {createEmptyProject} from './types';
import {migrateProjectData} from './migrations';
import {validateProject} from './validate';
import {applyModelTransaction} from './transactions';

describe('MEP model entities',()=>{
  it('accepts valid equipment and service runs with stable level references',()=>{
    const project=createEmptyProject('MEP coordination');
    const level=project.levels[0].id;
    project.mepDevices=[{id:'DIF-01',name:'Supply diffuser',kind:'diffuser',system:'hvac',position:{x:2,y:3},
      width:.3,depth:.3,height:.12,elevation:2.7,rotation:0,levelId:level,flowRate:120}];
    project.mepRuns=[
      {id:'DUCT-01',name:'Supply duct',kind:'duct',system:'hvac',start:{x:0,y:0},end:{x:5,y:0},
        width:.4,height:.25,elevation:2.5,insulationThickness:.025,levelId:level},
      {id:'PIPE-01',name:'Cold water',kind:'pipe',system:'plumbing',start:{x:0,y:1},end:{x:4,y:1},
        width:.05,height:.05,diameter:.05,elevation:1.1,levelId:level}
    ];
    expect(validateProject(project).filter(issue=>issue.severity==='error')).toEqual([]);
  });
  it('rejects duplicate IDs, degenerate runs, missing levels and invalid pipe diameter',()=>{
    const project=createEmptyProject();
    const level=project.levels[0].id;
    project.mepDevices=[{id:'same',name:'Fan',kind:'fan',system:'hvac',position:{x:0,y:0},width:1,depth:1,height:1,elevation:0,rotation:0,levelId:level}];
    project.mepRuns=[
      {id:'same',name:'Pipe',kind:'pipe',system:'plumbing',start:{x:0,y:0},end:{x:0,y:0},width:.1,height:.1,diameter:0,elevation:0,levelId:level},
      {id:'orphan',name:'Tray',kind:'cable-tray',system:'electrical',start:{x:0,y:0},end:{x:1,y:0},width:.2,height:.1,elevation:0,levelId:'missing'}
    ];
    const codes=validateProject(project).map(issue=>issue.code);
    expect(codes).toContain('DUPLICATE_OR_EMPTY_ID');
    expect(codes).toContain('INVALID_MEP_RUN');
    expect(codes).toContain('MISSING_LEVEL');
  });
  it('adds and updates MEP elements through atomic transactions',()=>{
    const project=createEmptyProject();
    const level=project.levels[0].id;
    const result=applyModelTransaction(project,[
      {type:'add-mep-device',device:{id:'AHU-01',name:'Air handling unit',kind:'ahu',system:'hvac',position:{x:1,y:1},
        width:1.4,depth:.8,height:1.8,elevation:0,rotation:0,levelId:level}},
      {type:'add-mep-run',run:{id:'DUCT-01',name:'Main supply',kind:'duct',system:'hvac',start:{x:1,y:1},end:{x:5,y:1},
        width:.5,height:.3,elevation:2.5,levelId:level}},
      {type:'update-mep-run',runId:'DUCT-01',patch:{width:.6}}
    ]);
    expect(result.project.mepDevices?.[0].id).toBe('AHU-01');
    expect(result.project.mepRuns?.[0].width).toBe(.6);
    expect(result.changedElementIds).toEqual(['AHU-01','DUCT-01']);
    expect(project.mepDevices).toBeUndefined();
  });
  it('normalizes pre-MEP projects without breaking schema-v1 migration',()=>{
    const legacy=createEmptyProject('legacy') as unknown as Record<string,unknown>;
    delete legacy.mepDevices;delete legacy.mepRuns;
    const migrated=migrateProjectData(legacy);
    expect(migrated?.mepDevices).toEqual([]);
    expect(migrated?.mepRuns).toEqual([]);
  });
});
