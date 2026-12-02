import type { Point2D, FurnitureParameters, FurnitureKind } from '../model/types';
export interface FurnitureSpec { kind:FurnitureKind; name:string; width:number; depth:number; height:number; parameters:FurnitureParameters; }
const spec=(kind:FurnitureKind,name:string,width:number,depth:number,height:number,parameters:FurnitureParameters={}):FurnitureSpec=>({kind,name,width,depth,height,parameters});
export const FURNITURE_CATALOG:Record<FurnitureKind,FurnitureSpec>={
 sofa:spec('sofa','3-seat sofa',2.1,.9,.82,{seatHeight:.44,backHeight:.78,armHeight:.58,upholsteryColor:'#77695c'}),
 bed:spec('bed','King bed',1.8,2,.55,{topThickness:.18,panelThickness:.06,finishColor:'#705d4b'}),
 'dining-table':spec('dining-table','Dining table · 6',1.8,.9,.76,{topThickness:.06,legHeight:.7,finishColor:'#9b7956'}),
 wardrobe:spec('wardrobe','Wardrobe',1.8,.6,2.4,{panelThickness:.018,doorCount:3,shelfCount:4,finishColor:'#8a8174'}),
 desk:spec('desk','Work desk',1.4,.7,.75,{topThickness:.05,legHeight:.7,drawerCount:2,finishColor:'#9b7956'}),
 armchair:spec('armchair','Lounge armchair',.85,.85,.82,{seatHeight:.44,backHeight:.78,armHeight:.6,upholsteryColor:'#77695c'}),
 'coffee-table':spec('coffee-table','Coffee table',1.2,.65,.42,{topThickness:.06,legHeight:.36,finishColor:'#9b7956'}),
 'side-table':spec('side-table','Side table',.55,.5,.55,{topThickness:.04,legHeight:.5,finishColor:'#9b7956'}),
 bookshelf:spec('bookshelf','Open bookshelf',.9,.32,1.8,{panelThickness:.025,shelfCount:5,finishColor:'#8a8174'}),
 'tv-console':spec('tv-console','Media console',1.8,.42,.55,{panelThickness:.025,doorCount:2,drawerCount:2,finishColor:'#8a8174'}),
 vanity:spec('vanity','Vanity desk',1.1,.5,.78,{topThickness:.04,legHeight:.72,drawerCount:3,finishColor:'#9b7956'}),
 bench:spec('bench','Bench',1.4,.42,.46,{seatHeight:.46,topThickness:.06,legHeight:.4,finishColor:'#9b7956'}),
 'dining-chair':spec('dining-chair','Dining chair',.48,.52,.86,{seatHeight:.46,backHeight:.82,finishColor:'#9b7956'}),
 nightstand:spec('nightstand','Bedside table',.55,.45,.55,{panelThickness:.02,drawerCount:2,finishColor:'#8a8174'}),
 'kitchen-base':spec('kitchen-base','Kitchen base cabinet',.9,.6,.86,{panelThickness:.018,doorCount:2,drawerCount:3,finishColor:'#8a8174'}),
 'kitchen-wall':spec('kitchen-wall','Kitchen wall cabinet',.9,.35,.72,{panelThickness:.018,doorCount:2,finishColor:'#8a8174'}),
 'kitchen-island':spec('kitchen-island','Kitchen island',1.8,.9,.92,{topThickness:.04,panelThickness:.018,drawerCount:3,finishColor:'#9b7956'})
};
export interface FurniturePlacement {id:string;kind:FurnitureKind;position:Point2D;rotation:number;width:number;depth:number;height:number;levelId:string;parameters:FurnitureParameters;}
export function createFurniture(kind:FurnitureKind,position:Point2D,levelId:string,rotation=0):FurniturePlacement{const preset=FURNITURE_CATALOG[kind];if(!preset)throw new Error('Unsupported furniture type');return{id:crypto.randomUUID(),kind,position:{...position},rotation,width:preset.width,depth:preset.depth,height:preset.height,levelId,parameters:{...preset.parameters}};}
export function furnitureFootprint(item:FurniturePlacement):Point2D[]{const c=Math.cos(item.rotation),s=Math.sin(item.rotation),hw=item.width/2,hd=item.depth/2;return[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,z])=>({x:item.position.x+x*c-z*s,y:item.position.y+x*s+z*c}));}