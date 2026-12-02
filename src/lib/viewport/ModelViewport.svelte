<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import type { Wall, Opening, Furniture, MaterialFinish } from '$lib/model/types';

  let { walls = [], openings = [], furniture = [], finishes = [] }: { walls: Wall[]; openings: Opening[]; furniture: Furniture[]; finishes: MaterialFinish[] } = $props();
  let host: HTMLDivElement;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let renderer: THREE.WebGLRenderer;
  let controls: OrbitControls;
  let wallGroup: THREE.Group;
  let furnitureGroup: THREE.Group;

  function rebuildWalls() {
    if (!wallGroup) return;
    wallGroup.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();}});
    wallGroup.clear();
    for (const wall of walls) {
      const dx=wall.end.x-wall.start.x, dz=wall.end.y-wall.start.y, length=Math.hypot(dx,dz);
      if (length<0.001) continue;
      const finish = finishes.find(item => item.id === wall.finishId);
      const material=new THREE.MeshStandardMaterial({color:finish?.colorHex ?? 0xd8d4ca,roughness:finish?.finish?.toLowerCase().includes('gloss') ? 0.28 : 0.78});
      const cuts=openings.filter(o=>o.wallId===wall.id).map(o=>({
        a:Math.max(0,o.offset-o.width/2), b:Math.min(length,o.offset+o.width/2),
        sill:Math.max(0,o.sill), top:Math.min(wall.height,o.sill+o.height)
      })).filter(o=>o.b>o.a).sort((a,b)=>a.a-b.a);
      const pieces:Array<{a:number;b:number;bottom:number;top:number}>=[];
      let cursor=0;
      for(const cut of cuts){
        if(cut.a>cursor) pieces.push({a:cursor,b:cut.a,bottom:0,top:wall.height});
        if(cut.sill>0) pieces.push({a:cut.a,b:cut.b,bottom:0,top:Math.min(cut.sill,wall.height)});
        if(cut.top<wall.height) pieces.push({a:cut.a,b:cut.b,bottom:cut.top,top:wall.height});
        cursor=Math.max(cursor,cut.b);
      }
      if(cursor<length) pieces.push({a:cursor,b:length,bottom:0,top:wall.height});
      for(const p of pieces){
        const w=p.b-p.a,h=p.top-p.bottom;
        if(w<=0.001||h<=0.001) continue;
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,wall.thickness),material);
        const t=(p.a+p.b)/2;
        mesh.position.set(wall.start.x+dx*t/length,(p.bottom+p.top)/2,-(wall.start.y+dz*t/length));
        mesh.rotation.y=Math.atan2(dz,dx);
        mesh.castShadow=true;mesh.receiveShadow=true;wallGroup.add(mesh);
      }
    }
  }

  function rebuildFurniture() {
    if (!furnitureGroup) return;
    furnitureGroup.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});
    furnitureGroup.clear();
    const material = (color:number) => new THREE.MeshStandardMaterial({color,roughness:.75});
    const part = (g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number) => {
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);
    };
    for(const item of furniture){
      const g=new THREE.Group();g.position.set(item.position.x,0,-item.position.y);g.rotation.y=-item.rotation;furnitureGroup.add(g);
      const w=item.width,d=item.depth,h=item.height;
      if(item.kind==='sofa'){part(g,0,.18,0,w,.36,d*.92,0x77695c);part(g,0,.43,d*.32,w,.5,d*.22,0x62564c);part(g,-w*.43,.38,0,.14,.45,d*.9,0x51483f);part(g,w*.43,.38,0,.14,.45,d*.9,0x51483f);}
      else if(item.kind==='bed'){part(g,0,.18,0,w,.32,d,0x705d4b);part(g,0,.37,0,w*.94,.12,d*.91,0xd5cbb9);part(g,0,h*.55,-d*.46,w,.75,.1,0x594c40);part(g,-w*.25,.49,-d*.28,w*.35,.12,.25,0xe7dfd2);part(g,w*.25,.49,-d*.28,w*.35,.12,.25,0xe7dfd2);}
      else if(item.kind==='dining-table'||item.kind==='desk'){part(g,0,h-.08,0,w,.16,d,0x9b7956);for(const sx of [-1,1])for(const sz of [-1,1])part(g,sx*w*.42,h/2,sz*d*.38,.07,h-.16,.07,0x5c5145);}
      else {part(g,0,h/2,0,w,h,d,0x8a8174);part(g,0,h*.52,d/2+.012,w*.48,.02,.02,0x4f4942);part(g,0,h*.52,d/2+.012,.025,.04,.025,0xc9a66b);}
    }
  }
  onMount(()=>{
    scene=new THREE.Scene();scene.background=new THREE.Color('#14151a');
    camera=new THREE.PerspectiveCamera(45,1,0.1,1000);camera.position.set(9,8,11);
    renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xdde6f4,0x36302a,2.1));
    const key=new THREE.DirectionalLight(0xffe2b5,3.2);key.position.set(7,12,5);key.castShadow=true;scene.add(key);
    const grid=new THREE.GridHelper(40,80,0x55515a,0x292b32);grid.position.y=-0.015;scene.add(grid);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:0x202127,roughness:0.95}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    wallGroup=new THREE.Group();scene.add(wallGroup);rebuildWalls();
    furnitureGroup=new THREE.Group();scene.add(furnitureGroup);rebuildFurniture();
    controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=0.07;controls.target.set(0,1,0);
    const resize=()=>{const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};
    const observer=new ResizeObserver(resize);observer.observe(host);resize();
    let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.dispose();renderer.domElement.remove();scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});};
  });
  $: if(wallGroup) { walls; openings; finishes; rebuildWalls(); }
  $: if(furnitureGroup) { furniture; rebuildFurniture(); }
</script>
<div class="viewport" bind:this={host} aria-label="Interactive 3D building model">
  {#if walls.length===0}<div class="hint">3D MODEL · Add walls in Floor Plan to build the model</div>{:else}<div class="count">{walls.length} WALLS · {openings.length} OPENINGS · {furniture.length} FURNITURE · ORBIT / PAN / ZOOM</div>{/if}
</div>
<style>
.viewport{position:absolute;inset:0;overflow:hidden;background:#14151a}
:global(.viewport canvas){width:100%;height:100%;display:block;outline:none}
.hint,.count{position:absolute;z-index:2;top:14px;left:16px;padding:8px 10px;border:1px solid #34353d;border-radius:4px;background:#191a20d9;color:#a3a4ad;font:9px 'DM Sans',sans-serif;letter-spacing:.8px;pointer-events:none}
.count{color:#c9a66b}
</style>
