import type {Column,Point2D} from '../model/types';
export function columnFootprint(column:Column,segments=24):Point2D[]{
 const a=column.rotation??0,c=Math.cos(a),s=Math.sin(a);
 if(column.shape==='circular')return Array.from({length:Math.max(8,segments)},(_,i)=>{const t=i*2*Math.PI/Math.max(8,segments),x=Math.cos(t)*column.width/2,y=Math.sin(t)*column.width/2;return{x:column.position.x+x*c-y*s,y:column.position.y+x*s+y*c};});
 return [{x:-column.width/2,y:-column.depth/2},{x:column.width/2,y:-column.depth/2},{x:column.width/2,y:column.depth/2},{x:-column.width/2,y:column.depth/2}].map(p=>({x:column.position.x+p.x*c-p.y*s,y:column.position.y+p.x*s+p.y*c}));
}
export function columnArea(column:Column):number{return column.shape==='circular'?Math.PI*(column.width/2)**2:column.width*column.depth;}
export function columnVolume(column:Column):number{return Number.isFinite(column.height)&&column.height>0?columnArea(column)*column.height:0;}
