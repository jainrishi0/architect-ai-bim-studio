import {describe,expect,it} from 'vitest';
import {createEmptyProject} from './types';
import {applyModelTransaction,ModelTransactionError} from './transactions';

describe('atomic model transactions',()=>{
  it('applies valid batches to a new copy and retains rollback snapshot',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    const wall={id:'wall-tx',start:{x:0,y:0},end:{x:4,y:0},thickness:.15,height:3,levelId:level};
    const result=applyModelTransaction(p,[{type:'add-wall',wall}]);
    expect(result.project.walls).toHaveLength(1);expect(p.walls).toHaveLength(0);
    expect(result.previous.walls).toHaveLength(0);expect(result.changedElementIds).toEqual(['wall-tx']);
  });
  it('rejects an invalid resulting model without mutating the source',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    expect(()=>applyModelTransaction(p,[{type:'add-wall',wall:{id:'bad',start:{x:0,y:0},end:{x:0,y:0},thickness:0,height:3,levelId:level}}])).toThrow(ModelTransactionError);
    expect(p.walls).toHaveLength(0);
  });
  it('rejects unknown commands passed through untyped JSON',()=>{
    const p=createEmptyProject();expect(()=>applyModelTransaction(p,[{type:'execute-script'} as never])).toThrow(/Unsupported model command/);
  });
  it('deletes hosted openings together with their wall',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    p.walls.push({id:'w',start:{x:0,y:0},end:{x:3,y:0},thickness:.15,height:3,levelId:level});
    p.openings.push({id:'o',wallId:'w',kind:'door',offset:1,width:.9,height:2.1,sill:0});
    const result=applyModelTransaction(p,[{type:'delete-wall',wallId:'w'}]);
    expect(result.project.walls).toHaveLength(0);expect(result.project.openings).toHaveLength(0);
  });
});
