<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import type { Wall, Opening } from '$lib/model/types';

  let { walls = [], openings = [] }: { walls: Wall[]; openings: Opening[] } = $props();
  let host: HTMLDivElement;
  let renderer: THREE.WebGLRenderer;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let controls: OrbitControls;
  let wallGroup: THREE.Group;

  function rebuildWalls() {
    if (!wallGroup) return;
    wallGroup.clear();
    for (const wall of walls) {
      const dx = wall.end.x - wall.start.x;
      const dz = wall.end.y - wall.start.y;
      const length = Math.hypot(dx, dz);
      if (length < 0.001) continue;
      const angle = Math.atan2(dz, dx);
      const material = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.78 });
      const cuts = openings.filter(o => o.wallId === wall.id)
        .map(o => ({ start: Math.max(0, o.offset - o.width / 2), end: Math.min(length, o.offset + o.width / 2), sill: o.sill, top: Math.min(wall.height, o.sill + o.height) }))
        .filter(o => o.end > o.start).sort((a,b)=>a.start-b.start);
      const spans: Array<{a:number;b:number;bottom:number;top:number}> = [];
      let cursor = 0;
      for (const cut of cuts) {
        if (cut.start > cursor) spans.push({a:cursor,b:cut.start,bottom:0,top:wall.height});
        if (cut.sill > 0) spans.push({a:cut.start,b:cut.end,bottom:0,top:Math.min(cut.sill,wall.height)});
        if (cut.top < wall.height) spans.push({a:cut.start,b:cut.end,bottom:cut.top,top:wall.height});
        cursor = Math.max(cursor,cut.end);
      }
      if (cursor < length) spans.push({a:cursor,b:length,bottom:0,top:wall.height});
      for (const span of spans) {
        const segmentLength=span.b-span.a, segmentHeight=span.top-span.bottom;
        if (segmentLength<=0.001 || segmentHeight<=0.001) continue;
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(segmentLength,segmentHeight,wall.thickness),material);
        const along=(span.a+span.b)/2;
        mesh.position.set(wall.start.x+dx*along/length,(span.bottom+span.top)/2,-(wall.start.y+dz*along/length));
        mesh.rotation.y=angle;
        mesh.castShadow=true; mesh.receiveShadow=true; wallGroup.add(mesh);
      }
    }pt lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import type { Wall, Opening } from '$lib/model/types';

  let { walls = [], openings = [] }: { walls: Wall[]; openings: Opening[] } = $props();
  let host: HTMLDivElement;
  let renderer: THREE.WebGLRenderer;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let controls: OrbitControls;
  let wallGroup: THREE.Group;

  function rebuildWalls() {
    if (!wallGroup) return;
    wallGroup.clear();
    for (const wall of walls) {
      const dx = wall.end.x - wall.start.x;
      const dz = wall.end.y - wall.start.y;
      const length = Math.hypot(dx, dz);
      if (length < 0.001) continue;
      const geometry = new THREE.BoxGeometry(length, wall.height, wall.thickness);
      const material = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.78 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((wall.start.x + wall.end.x) / 2, wall.height / 2, -(wall.start.y + wall.end.y) / 2);
      mesh.rotation.y = Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wallGroup.add(mesh);
    }
  }

  onMount(() => {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#14151a');
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(9, 8, 11);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const ambient = new THREE.HemisphereLight(0xdde6f4, 0x36302a, 2.1);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffe2b5, 3.2);
    key.position.set(7, 12, 5);
    key.castShadow = true;
    scene.add(key);

    const grid = new THREE.GridHelper(40, 80, 0x55515a, 0x292b32);
    grid.position.y = -0.015;
    scene.add(grid);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x202127, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    wallGroup = new THREE.Group();
    scene.add(wallGroup);
    rebuildWalls();

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 1, 0);
    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  });

  $: if (wallGroup) rebuildWalls();
</script>

<div class="viewport" bind:this={host} aria-label="Interactive 3D building model">
  {#if walls.length === 0}
    <div class="hint">3D MODEL · Add walls in Floor Plan to build the model</div>
  {:else}
    <div class="count">{walls.length} WALL{walls.length === 1 ? '' : 'S'} · ORBIT / PAN / ZOOM</div>
  {/if}
</div>

<style>
  .viewport{position:absolute;inset:0;overflow:hidden;background:#14151a}
  :global(.viewport canvas){width:100%;height:100%;display:block;outline:none}
  .hint,.count{position:absolute;z-index:2;top:14px;left:16px;padding:8px 10px;border:1px solid #34353d;border-radius:4px;background:#191a20d9;color:#a3a4ad;font:9px 'DM Sans',sans-serif;letter-spacing:.8px;pointer-events:none}
  .count{color:#c9a66b}
</style>
