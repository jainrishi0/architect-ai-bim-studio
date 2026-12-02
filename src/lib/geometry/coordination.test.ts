import { describe,expect,it } from 'vitest';
import { createFurniture } from './furniture';
import { checkFurnitureOverlaps, checkFurnitureClearances } from './coordination';

describe('furniture coordination checks',()=>{
  it('reports colliding rotated footprints on the same level',()=>{
    const a=createFurniture('sofa',{x:0,y:0},'level');
    const b=createFurniture('coffee-table',{x:.2,y:.1},'level',Math.PI/4);
    expect(checkFurnitureOverlaps([a,b])).toHaveLength(1);
  });
  it('does not report separate objects or objects on different levels',()=>{
    const a=createFurniture('sofa',{x:0,y:0},'ground');
    const b=createFurniture('sofa',{x:5,y:5},'ground');
    const c=createFurniture('sofa',{x:0,y:0},'upper');
    expect(checkFurnitureOverlaps([a,b,c])).toHaveLength(0);
  });
  it('warns on tight but non-overlapping furniture clearance using an advisory threshold',()=>{const a=createFurniture('sofa',{x:0,y:0},'ground');const b=createFurniture('side-table',{x:1.5,y:0},'ground');expect(checkFurnitureClearances([a,b],.9)).toHaveLength(1);const c=createFurniture('side-table',{x:3.5,y:0},'ground');expect(checkFurnitureClearances([a,c],.9)).toHaveLength(0);});
  it('does not flag edge-touching footprints as collision',()=>{
    const a=createFurniture('side-table',{x:0,y:0},'ground');
    const b=createFurniture('side-table',{x:.55,y:0},'ground');
    expect(checkFurnitureOverlaps([a,b])).toHaveLength(0);
  });
});
