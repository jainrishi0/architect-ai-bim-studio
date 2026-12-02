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
  it('supports transactional railing placement and height edits',()=>{const p=createEmptyProject(),level=p.levels[0].id;const railing={id:'RA-tx',start:{x:0,y:0},end:{x:3,y:0},height:1,profileWidth:.05,postSpacing:1,baseOffset:0,levelId:level};const result=applyModelTransaction(p,[{type:'add-railing',railing},{type:'update-railing',railingId:'RA-tx',patch:{height:1.1}}]);expect(result.project.railings?.[0].height).toBe(1.1);});
  it('supports transactional ramp placement and rise edits',()=>{const p=createEmptyProject(),level=p.levels[0].id;const ramp={id:'R-tx',position:{x:0,y:0},width:1.2,run:3,rise:.25,thickness:.15,rotation:0,levelId:level};const result=applyModelTransaction(p,[{type:'add-ramp',ramp},{type:'update-ramp',rampId:'R-tx',patch:{rise:.2}}]);expect(result.project.ramps?.[0].rise).toBe(.2);});
  it('supports transactional stair placement and riser edits',()=>{const p=createEmptyProject(),level=p.levels[0].id;const stair={id:'ST-tx',position:{x:0,y:0},width:1.2,run:3,rise:2.8,risers:16,rotation:0,levelId:level};const result=applyModelTransaction(p,[{type:'add-stair',stair},{type:'update-stair',stairId:'ST-tx',patch:{risers:17}}]);expect(result.project.stairs?.[0].risers).toBe(17);});
  it('supports transactional beam placement and span edits',()=>{const p=createEmptyProject(),level=p.levels[0].id;const beam={id:'B-tx',start:{x:0,y:0},end:{x:3,y:0},width:.2,depth:.3,levelId:level,elevationOffset:2.8};const result=applyModelTransaction(p,[{type:'add-beam',beam},{type:'update-beam',beamId:'B-tx',patch:{end:{x:4,y:0}}}]);expect(result.project.beams?.[0].end.x).toBe(4);});
  it('supports atomic column placement and parameter updates',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    const column={id:'C-1',position:{x:1,y:1},shape:'rectangular' as const,width:.3,depth:.3,height:3,rotation:0,levelId:level};
    const result=applyModelTransaction(p,[{type:'add-column',column},{type:'update-column',columnId:'C-1',patch:{height:3.5,rotation:.2}}]);
    expect(result.project.columns?.[0].height).toBe(3.5);expect(result.changedElementIds).toEqual(['C-1']);
  });
  it('atomically edits hosted openings and slab void polygons',()=>{
    const p=createEmptyProject(),level=p.levels[0].id;
    p.walls.push({id:'wall-tx',start:{x:0,y:0},end:{x:5,y:0},thickness:.2,height:3,levelId:level});
    p.slabs=[{id:'slab-tx',name:'Plate',polygon:[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}],thickness:.2,levelId:level}];
    const result=applyModelTransaction(p,[
      {type:'add-opening',opening:{id:'door-tx',wallId:'wall-tx',kind:'door',offset:1,width:.9,height:2.1,sill:0}},
      {type:'update-slab',slabId:'slab-tx',patch:{holes:[[{x:1,y:1},{x:2,y:1},{x:2,y:2},{x:1,y:2}]]}}
    ]);
    expect(result.project.openings).toHaveLength(1);expect(result.project.slabs?.[0].holes).toHaveLength(1);
    expect(result.changedElementIds).toEqual(['door-tx','slab-tx']);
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
