<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import type { Wall, Opening, Furniture, MaterialFinish, Level, FloorSlab, Column, Beam, Stair, Ramp, Railing, Roof, MEPDevice, MEPRun } from '$lib/model/types';
  import { buildStairAssemblyGeometry } from '$lib/geometry/stair-layouts';
  import { buildCabinetAssembly, cabinetSpecFromFurniture } from '$lib/geometry/cabinetry';
  import { roofElevationAt } from '$lib/geometry/roofs';
  import { buildMultiPlaneRoof } from '$lib/geometry/multi-plane-roofs';

  let { walls = [], openings = [], furniture = [], finishes = [], levels = [], slabs = [], columns = [], beams = [], stairs = [], ramps = [], railings = [], roofs = [], mepDevices = [], mepRuns = [] }: { walls: Wall[]; openings: Opening[]; furniture: Furniture[]; finishes: MaterialFinish[]; levels:Level[]; slabs:FloorSlab[]; columns:Column[]; beams:Beam[]; stairs:Stair[]; ramps:Ramp[]; railings:Railing[]; roofs:Roof[]; mepDevices:MEPDevice[]; mepRuns:MEPRun[] } = $props();
  let host: HTMLDivElement;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let renderer: THREE.WebGLRenderer;
  let controls: OrbitControls;
  let wallGroup: THREE.Group;
  let furnitureGroup: THREE.Group;
  let slabGroup: THREE.Group;
  let columnGroup: THREE.Group;
  let beamGroup: THREE.Group;
  let stairGroup: THREE.Group;
  let rampGroup: THREE.Group;
  let railingGroup: THREE.Group;
  let roofGroup: THREE.Group;
  let mepGroup: THREE.Group;

  function rebuildMep() {
    if(!mepGroup)return;
    mepGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    mepGroup.clear();
    const colors:Record<string,number>={hvac:0x76a7b8,plumbing:0x5a9bb4,electrical:0xcaa66d,'fire-protection':0xc96f65,lighting:0xd8c782,data:0x8c83b5};
    for(const device of mepDevices){
      if(device.width<=0||device.depth<=0||device.height<=0)continue;
      const level=levels.find(item=>item.id===device.levelId)?.elevation??0;
      const geometry=new THREE.BoxGeometry(device.width,device.height,device.depth);
      const material=new THREE.MeshStandardMaterial({color:colors[device.system]??0x8e9ba0,roughness:.72,transparent:true,opacity:.88});
      const mesh=new THREE.Mesh(geometry,material);mesh.position.set(device.position.x,level+device.elevation+device.height/2,-device.position.y);
      mesh.rotation.y=-device.rotation;mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=device.id;mepGroup.add(mesh);
    }
    for(const run of mepRuns){
      const dx=run.end.x-run.start.x,dy=run.end.y-run.start.y,length=Math.hypot(dx,dy);
      if(length<=1e-6||run.width<=0||run.height<=0)continue;
      const level=levels.find(item=>item.id===run.levelId)?.elevation??0;
      const center={x:(run.start.x+run.end.x)/2,y:(run.start.y+run.end.y)/2};
      const material=new THREE.MeshStandardMaterial({color:colors[run.system]??0x8e9ba0,roughness:.65});
      let mesh:THREE.Mesh;
      if(run.kind==='pipe'&&run.diameter&&run.diameter>0){
        const geometry=new THREE.CylinderGeometry(run.diameter/2,run.diameter/2,length,16);
        mesh=new THREE.Mesh(geometry,material);
        const direction=new THREE.Vector3(dx,0,-dy).normalize();
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
      }else{
        const geometry=new THREE.BoxGeometry(length,run.height,run.width);
        mesh=new THREE.Mesh(geometry,material);mesh.rotation.y=Math.atan2(dy,dx);
      }
      mesh.position.set(center.x,level+run.elevation+run.height/2,-center.y);
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=run.id;mepGroup.add(mesh);
    }
  }

  function rebuildWalls() {
    if (!wallGroup) return;
    wallGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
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
        const elevation=levels.find(level=>level.id===wall.levelId)?.elevation??0;
        mesh.position.set(wall.start.x+dx*t/length,(p.bottom+p.top)/2+elevation,-(wall.start.y+dz*t/length));
        mesh.rotation.y=Math.atan2(dz,dx);
        mesh.castShadow=true;mesh.receiveShadow=true;wallGroup.add(mesh);
      }
    }
  }

  function rebuildSlabs() {
    if(!slabGroup)return;
    slabGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    slabGroup.clear();
    for(const slab of slabs){
      if(slab.polygon.length<3)continue;
      const shape=new THREE.Shape();shape.moveTo(slab.polygon[0].x,-slab.polygon[0].y);
      for(let i=1;i<slab.polygon.length;i++)shape.lineTo(slab.polygon[i].x,-slab.polygon[i].y);
      shape.closePath();
      for(const ring of slab.holes??[]){if(ring.length<3)continue;const hole=new THREE.Path();hole.moveTo(ring[0].x,-ring[0].y);for(let i=1;i<ring.length;i++)hole.lineTo(ring[i].x,-ring[i].y);hole.closePath();shape.holes.push(hole);}
      const geometry=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.001,slab.thickness),bevelEnabled:false,steps:1});geometry.rotateX(-Math.PI/2);
      const finish=finishes.find(item=>item.id===slab.finishId);
      const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:finish?.colorHex??0xb9b1a3,roughness:.85}));
      mesh.position.y=(levels.find(level=>level.id===slab.levelId)?.elevation??0)-slab.thickness;mesh.receiveShadow=true;mesh.castShadow=true;slabGroup.add(mesh);
    }
  }
  function rebuildRoofs(){
    if(!roofGroup)return;
    roofGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});roofGroup.clear();
    for(const roof of roofs){
      if(roof.polygon.length<3||roof.thickness<=0)continue;
      const level=levels.find(l=>l.id===roof.levelId)?.elevation??0;
      const finish=finishes.find(f=>f.id===roof.finishId);
      const material=new THREE.MeshStandardMaterial({color:finish?.colorHex??0x8f8a7f,roughness:.8,side:THREE.DoubleSide});
      if(roof.form==='gable'||roof.form==='hip'){
        try{
          const generated=buildMultiPlaneRoof({id:roof.id,outline:roof.polygon,form:roof.form,ridgeAxis:roof.ridgeAxis??'x',
            eaveElevation:roof.elevationOffset,pitchDegrees:roof.pitchDegrees,thickness:roof.thickness,overhang:roof.overhang??0});
          for(const plane of generated.planes){
            const vertices:number[]=[];
            const point=(p:{x:number;y:number;z:number},underside=false)=>[p.x,level+p.z-(underside?roof.thickness:0),-p.y];
            const triangle=(a:number[],b:number[],c:number[])=>vertices.push(...a,...b,...c);
            const points=plane.points;
            for(let i=1;i<points.length-1;i++){
              triangle(point(points[0]),point(points[i]),point(points[i+1]));
              triangle(point(points[0],true),point(points[i+1],true),point(points[i],true));
            }
            for(let i=0;i<points.length;i++){
              const next=(i+1)%points.length,a=point(points[i]),b=point(points[next]),c=point(points[next],true),d=point(points[i],true);
              triangle(a,b,c);triangle(a,c,d);
            }
            const geometry=new THREE.BufferGeometry();
            geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
            geometry.computeVertexNormals();
            const mesh=new THREE.Mesh(geometry,material.clone());mesh.name=plane.id;mesh.castShadow=true;mesh.receiveShadow=true;roofGroup.add(mesh);
          }
        }catch(error){console.warn('Multi-plane roof could not be generated',roof.id,error);}
        material.dispose();
        continue;
      }
      const shape=new THREE.Shape();shape.moveTo(roof.polygon[0].x,roof.polygon[0].y);
      for(let i=1;i<roof.polygon.length;i++)shape.lineTo(roof.polygon[i].x,roof.polygon[i].y);
      shape.closePath();
      const geometry=new THREE.ExtrudeGeometry(shape,{depth:roof.thickness,bevelEnabled:false,steps:1});geometry.rotateX(-Math.PI/2);const pos=geometry.attributes.position;
      for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),extrusion=pos.getY(i),base=level+roofElevationAt(roof,{x,y:-z});pos.setY(i,base-(extrusion>0?roof.thickness:0));}
      geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;roofGroup.add(mesh);
    }
  }
  function rebuildRailings(){
    if(!railingGroup)return;
    railingGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});railingGroup.clear();
    for(const railing of railings){
      const dx=railing.end.x-railing.start.x,dy=railing.end.y-railing.start.y,length=Math.hypot(dx,dy);if(length<1e-4)continue;
      const level=levels.find(l=>l.id===railing.levelId)?.elevation??0,finish=finishes.find(f=>f.id===railing.finishId),material=new THREE.MeshStandardMaterial({color:finish?.colorHex??0xc0a477,roughness:.55});
      const run=new THREE.Group(),size=railing.profileWidth,posts=Math.max(2,Math.ceil(length/railing.postSpacing)+1);
      for(let i=0;i<posts;i++){const x=length*i/(posts-1),post=new THREE.Mesh(new THREE.BoxGeometry(size,railing.height,size),material.clone());post.position.set(x,railing.baseOffset+railing.height/2,0);post.castShadow=true;run.add(post);}
      for(const z of [railing.height-size/2,railing.height*.52]){const rail=new THREE.Mesh(new THREE.BoxGeometry(length,size,size),material.clone());rail.position.set(length/2,railing.baseOffset+z,0);rail.castShadow=true;run.add(rail);}
      run.position.set(railing.start.x,level,-railing.start.y);run.rotation.y=Math.atan2(dy,dx);railingGroup.add(run);
    }
  }
  function rebuildRamps(){
    if(!rampGroup)return;
    rampGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});rampGroup.clear();
    for(const ramp of ramps){if(ramp.run<=0||ramp.width<=0||ramp.thickness<=0)continue;const level=levels.find(l=>l.id===ramp.levelId)?.elevation??0,finish=finishes.find(f=>f.id===ramp.finishId);const mesh=new THREE.Mesh(new THREE.BoxGeometry(ramp.run,ramp.thickness,ramp.width),new THREE.MeshStandardMaterial({color:finish?.colorHex??0x9bada8,roughness:.78}));mesh.position.set(ramp.run/2,ramp.rise/2-ramp.thickness/2,-ramp.width/2);mesh.rotation.z=Math.atan2(ramp.rise,ramp.run);mesh.castShadow=true;mesh.receiveShadow=true;const group=new THREE.Group();group.add(mesh);group.position.set(ramp.position.x,level,-ramp.position.y);group.rotation.y=ramp.rotation;rampGroup.add(group);}
  }
  function rebuildStairs(){
    if(!stairGroup)return;
    stairGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    stairGroup.clear();
    for(const stair of stairs){
      if(stair.risers<1||stair.run<=0||stair.rise<=0)continue;
      const level=levels.find(l=>l.id===stair.levelId)?.elevation??0;
      const finish=finishes.find(f=>f.id===stair.finishId);
      const material=new THREE.MeshStandardMaterial({color:finish?.colorHex??0xb8b1a5,roughness:.75});
      let geometry;
      try{geometry=buildStairAssemblyGeometry(stair);}catch{continue;}
      for(const flight of geometry.flights){
        for(const tread of flight.treads){
          const p0=tread.polygon[0],p1=tread.polygon[1],p2=tread.polygon[2];
          const depth=Math.hypot(p1.x-p0.x,p1.y-p0.y),width=Math.hypot(p2.x-p1.x,p2.y-p1.y);
          const angle=Math.atan2(p1.y-p0.y,p1.x-p0.x),riser=Math.max(.001,flight.riserHeight);
          const treadMesh=new THREE.Mesh(new THREE.BoxGeometry(depth,.045,width),material.clone());
          treadMesh.position.set(tread.center.x,level+tread.elevation-.0225,-tread.center.y);
          treadMesh.rotation.y=angle;treadMesh.castShadow=true;treadMesh.receiveShadow=true;stairGroup.add(treadMesh);
          const front={x:(p1.x+p2.x)/2,y:(p1.y+p2.y)/2};
          const riserMesh=new THREE.Mesh(new THREE.BoxGeometry(.035,riser,width),material.clone());
          riserMesh.position.set(front.x,level+tread.elevation-riser/2,-front.y);
          riserMesh.rotation.y=angle;riserMesh.castShadow=true;stairGroup.add(riserMesh);
        }
      }
      for(const landing of geometry.landings){
        const p0=landing.polygon[0],p1=landing.polygon[1],p2=landing.polygon[2];
        const depth=Math.hypot(p1.x-p0.x,p1.y-p0.y),width=Math.hypot(p2.x-p1.x,p2.y-p1.y);
        const center=landing.polygon.reduce((sum,p)=>({x:sum.x+p.x/4,y:sum.y+p.y/4}),{x:0,y:0});
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(depth,.05,width),material.clone());
        mesh.position.set(center.x,level+landing.elevation-.025,-center.y);
        mesh.rotation.y=Math.atan2(p1.y-p0.y,p1.x-p0.x);mesh.castShadow=true;mesh.receiveShadow=true;stairGroup.add(mesh);
      }
    }
  }
  function rebuildBeams(){
    if(!beamGroup)return;
    beamGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    beamGroup.clear();
    for(const beam of beams){
      const dx=beam.end.x-beam.start.x,dy=beam.end.y-beam.start.y,length=Math.hypot(dx,dy);if(length<1e-4)continue;
      const elevation=levels.find(l=>l.id===beam.levelId)?.elevation??0,finish=finishes.find(f=>f.id===beam.finishId);
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,beam.depth,beam.width),new THREE.MeshStandardMaterial({color:finish?.colorHex??0xaaa8a1,roughness:.72}));
      mesh.position.set((beam.start.x+beam.end.x)/2,elevation+beam.elevationOffset,-(beam.start.y+beam.end.y)/2);mesh.rotation.y=Math.atan2(dy,dx);mesh.castShadow=true;mesh.receiveShadow=true;beamGroup.add(mesh);
    }
  }
  function rebuildColumns(){
    if(!columnGroup)return;
    columnGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    columnGroup.clear();
    for(const column of columns){
      const level=levels.find(l=>l.id===column.levelId)?.elevation??0,finish=finishes.find(f=>f.id===column.finishId);
      const geometry=column.shape==='circular'?new THREE.CylinderGeometry(column.width/2,column.width/2,column.height,24):new THREE.BoxGeometry(column.width,column.height,column.depth);
      const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:finish?.colorHex??0x9d9b96,roughness:.72}));
      mesh.position.set(column.position.x,level+column.height/2,-column.position.y);mesh.rotation.y=-column.rotation;mesh.castShadow=true;mesh.receiveShadow=true;columnGroup.add(mesh);
    }
  }
  function rebuildFurniture() {
    if (!furnitureGroup) return;
    furnitureGroup.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach((m:THREE.Material)=>m.dispose());}});
    furnitureGroup.clear();
    const material = (color:number) => new THREE.MeshStandardMaterial({color,roughness:.75});
    const colorHex=(value:string)=>Number.parseInt(value.replace('#',''),16);
    const part = (g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number) => {
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);
    };
    for(const item of furniture){
      const g=new THREE.Group();g.position.set(item.position.x,levels.find(level=>level.id===item.levelId)?.elevation??0,-item.position.y);g.rotation.y=-item.rotation;furnitureGroup.add(g);
      const w=item.width,d=item.depth,h=item.height,p=item.parameters??{};
      const seat=p.seatHeight??Math.min(.46,h*.55),back=p.backHeight??h*.9,arm=p.armHeight??h*.7,top=p.topThickness??.06,leg=p.legHeight??Math.max(.08,h-top),panel=p.panelThickness??.025;
      const finish=colorHex(p.finishColor??'#8a8174'),fabric=colorHex(p.upholsteryColor??'#77695c');
      if(item.kind==='sofa'||item.kind==='armchair'||item.kind==='bench'){const sw=item.kind==='armchair'?w*.78:w,sd=item.kind==='bench'?d*.86:d*.82;part(g,0,seat*.48,0,sw,seat*.22,sd,fabric);part(g,0,seat+(back-seat)*.45,-d*.38,sw,Math.max(.12,back-seat),.12,fabric);if(item.kind!=='bench'){part(g,-w*.44,arm*.48,0,w*.12,arm,d*.9,finish);part(g,w*.44,arm*.48,0,w*.12,arm,d*.9,finish);}for(const sx of [-1,1])for(const sz of [-1,1])part(g,sx*w*.38,seat*.22,sz*d*.34,.045,seat*.42,.045,finish);}
      else if(['wardrobe','bookshelf','tv-console','nightstand','kitchen-base','kitchen-wall','kitchen-island','vanity'].includes(item.kind)){
        try{
          const assembly=buildCabinetAssembly(cabinetSpecFromFurniture(item));
          for(const panelPart of assembly.parts){
            const panelColor=panelPart.materialRole==='back'?0x9b978f:panelPart.materialRole==='interior'?0xaaa69e:finish;
            const cx=panelPart.x+panelPart.width/2-w/2,cy=panelPart.z+panelPart.height/2,cz=d/2-panelPart.y-panelPart.depth/2;
            part(g,cx,cy,cz,panelPart.width,panelPart.height,panelPart.depth,panelColor);
          }
          for(let index=0;index<Math.min(4,p.drawerCount??0);index++)part(g,0,h*.2+index*.11,d/2+.03,.08,.018,.025,0x6f6a63);
        }catch{
          part(g,0,h/2,0,w,h,d,finish);
        }
      }
      else if(item.kind==='bed'){part(g,0,.18,0,w,.32,d,finish);part(g,0,.37,0,w*.94,.12,d*.91,0xd5cbb9);part(g,0,h*.55,-d*.46,w,.75,.1,finish);part(g,-w*.25,.49,-d*.28,w*.35,.12,.25,0xe7dfd2);part(g,w*.25,.49,-d*.28,w*.35,.12,.25,0xe7dfd2);}
      else if(['dining-table','desk','coffee-table','side-table','vanity','kitchen-island'].includes(item.kind)){part(g,0,h-top/2,0,w,top,d,finish);for(const sx of [-1,1])for(const sz of [-1,1])part(g,sx*w*.42,leg/2,sz*d*.38,.06,Math.max(.05,leg),.06,finish);for(let n=0;n<Math.min(4,p.drawerCount??0);n++)part(g,0,h*.65-n*.09,d/2+.012,w*.35,.07,.025,finish);}
      else if(item.kind==='dining-chair'){part(g,0,seat,0,w*.9,.07,d*.82,finish);part(g,0,back*.55,-d*.35,w*.9,Math.max(.1,back-seat),.06,finish);for(const sx of [-1,1])for(const sz of [-1,1])part(g,sx*w*.38,seat/2,sz*d*.32,.04,seat,.04,finish);}
      else {part(g,0,h/2,0,w,h,d,finish);if(item.kind==='bookshelf'){const n=Math.max(1,p.shelfCount??4);for(let k=1;k<=n;k++)part(g,0,h*k/(n+1),0,w-panel,d-panel,panel,finish);}else{const n=Math.max(1,p.doorCount??2);for(let k=0;k<n;k++)part(g,-w/2+w*(k+.5)/n,h*.52,d/2+.012,w/n-panel,.78*h,.025,finish);for(let k=0;k<Math.min(5,p.drawerCount??0);k++)part(g,0,h*.2+k*.11,d/2+.025,w*.7,.07,.025,finish);}}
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
    slabGroup=new THREE.Group();scene.add(slabGroup);rebuildSlabs();
    columnGroup=new THREE.Group();scene.add(columnGroup);rebuildColumns();
    beamGroup=new THREE.Group();scene.add(beamGroup);rebuildBeams();
    stairGroup=new THREE.Group();scene.add(stairGroup);rebuildStairs();
    rampGroup=new THREE.Group();scene.add(rampGroup);rebuildRamps();
    railingGroup=new THREE.Group();scene.add(railingGroup);rebuildRailings();
    roofGroup=new THREE.Group();scene.add(roofGroup);rebuildRoofs();
    mepGroup=new THREE.Group();scene.add(mepGroup);rebuildMep();
    controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=0.07;controls.target.set(0,1,0);
    const resize=()=>{const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};
    const observer=new ResizeObserver(resize);observer.observe(host);resize();
    let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.dispose();renderer.domElement.remove();scene.traverse((o:THREE.Object3D)=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});};
  });
  $effect(() => { walls; openings; finishes; if(wallGroup) rebuildWalls(); });
  $effect(() => { furniture; if(furnitureGroup) rebuildFurniture(); });
  $effect(() => { slabs; levels; finishes; if(slabGroup) rebuildSlabs(); });
  $effect(() => { columns; levels; finishes; if(columnGroup) rebuildColumns(); });
  $effect(() => { beams; levels; finishes; if(beamGroup) rebuildBeams(); });
  $effect(() => { stairs; levels; finishes; if(stairGroup) rebuildStairs(); });
  $effect(() => { ramps; levels; finishes; if(rampGroup) rebuildRamps(); });
  $effect(() => { railings; levels; finishes; if(railingGroup) rebuildRailings(); });
  $effect(() => { roofs; levels; finishes; if(roofGroup) rebuildRoofs(); });
  $effect(() => { mepDevices; mepRuns; levels; if(mepGroup) rebuildMep(); });
</script>
<div class="viewport" bind:this={host} aria-label="Interactive 3D building model">
  {#if walls.length===0}<div class="hint">3D MODEL · Add walls in Floor Plan to build the model</div>{:else}<div class="count">{walls.length} WALLS · {openings.length} OPENINGS · {columns.length} COLUMNS · {beams.length} BEAMS · {stairs.length} STAIRS · {ramps.length} RAMPS · {railings.length} RAILINGS · {roofs.length} ROOFS · {furniture.length} FURNITURE · ORBIT / PAN / ZOOM</div>{/if}
</div>
<style>
.viewport{position:absolute;inset:0;overflow:hidden;background:#14151a}
:global(.viewport canvas){width:100%;height:100%;display:block;outline:none}
.hint,.count{position:absolute;z-index:2;top:14px;left:16px;padding:8px 10px;border:1px solid #34353d;border-radius:4px;background:#191a20d9;color:#a3a4ad;font:9px 'DM Sans',sans-serif;letter-spacing:.8px;pointer-events:none}
.count{color:#c9a66b}
</style>
