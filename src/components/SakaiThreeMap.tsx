import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { BloomEffect, EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import { zzfx } from 'zzfx';
import {
  BUILD_TOOLS,
  GRID_SIZE,
  REAL_RAIL_CELLS,
  type CityTile,
} from '../engine/cityGrid';
import { useSimulationStore, type IsoLayer } from '../store/useSimulationStore';

CameraControls.install({ THREE });

const HALF = GRID_SIZE / 2;

function playGameSfx(kind: 'click' | 'build' | 'error' | 'year', muted: boolean) {
  if (muted) return;
  try {
    if (kind === 'click') zzfx(0.4, 0, 520, 0.01, 0.03, 0.05, 0, 1.2);
    else if (kind === 'build') zzfx(0.7, 0, 260, 0.02, 0.08, 0.14, 1, 1.6, 8);
    else if (kind === 'error') zzfx(0.6, 0, 140, 0.02, 0.08, 0.18, 3, 0.8, -4);
    else zzfx(0.7, 0, 440, 0.02, 0.12, 0.25, 0, 1.5, 6);
  } catch {
    // ignore audio context errors before user gesture
  }
}

function getHeatmapHex(tile: CityTile, layer: IsoLayer): number | null {
  if (layer === 'value') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return 0x0c2d48;
    if (tile.val >= 80) return 0x10b981;
    if (tile.val >= 65) return 0x34d399;
    if (tile.val >= 45) return 0xfbbf24;
    return 0xef4444;
  }
  if (layer === 'aging') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return 0x0c2d48;
    if (tile.aging >= 36) return 0xe11d48;
    if (tile.aging >= 26) return 0xf97316;
    if (tile.aging >= 18) return 0xfacc15;
    return 0x22c55e;
  }
  if (layer === 'walk') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return 0x0c2d48;
    if (tile.walk >= 80) return 0x2563eb;
    if (tile.walk >= 65) return 0x38bdf8;
    if (tile.walk >= 48) return 0x94a3b8;
    return 0x475569;
  }
  return null;
}

const WARD_ANCHORS: { name: string; x: number; y: number }[] = [
  { name: '堺区', x: 15, y: 6 },
  { name: '北区', x: 24, y: 8 },
  { name: '西区', x: 11, y: 17 },
  { name: '中区', x: 23, y: 18 },
  { name: '東区', x: 30, y: 16 },
  { name: '美原区', x: 36, y: 16 },
  { name: '南区', x: 21, y: 29 },
];

export const SakaiThreeMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<CameraControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const cityGroupRef = useRef<THREE.Group | null>(null);
  const hitMeshesRef = useRef<THREE.Mesh[]>([]);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);

  const {
    grid,
    sim,
    activeTool,
    isoLayer,
    selectedTileCoord,
    toastMessage,
    setActiveTool,
    setIsoLayer,
  } = useSimulationStore();

  const [hoverInfo, setHoverInfo] = useState<CityTile | null>(null);

  const resetCamera = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.setLookAt(22, 28, 28, 0, 0, 1, true);
  }, []);

  // Initialize Three.js + Postprocessing + CameraControls once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c18);
    scene.fog = new THREE.FogExp2(0x070c18, 0.0085);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 220);
    camera.position.set(22, 28, 28);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Postprocessing Composer (Cinematic Bloom)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new BloomEffect({
      intensity: 0.55,
      luminanceThreshold: 0.72,
      luminanceSmoothing: 0.25,
      mipmapBlur: true,
    });
    composer.addPass(new EffectPass(camera, bloom));

    // Lighting (Warm Sun + Cool Sky Hemisphere)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.8);
    sun.position.set(24, 38, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 110;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // CameraControls (smooth pan/zoom/rotate for mouse & touch)
    const controls = new CameraControls(camera, renderer.domElement);
    controls.minDistance = 14;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.42;
    controls.minPolarAngle = 0.35;
    controls.dampingFactor = 0.08;
    controls.setTarget(0, 0, 1, false);
    controlsRef.current = controls;

    // Group holding all Sakai City 3D tiles & buildings
    const cityGroup = new THREE.Group();
    scene.add(cityGroup);
    cityGroupRef.current = cityGroup;

    // Animated Trains & Trams Group
    const transitGroup = new THREE.Group();
    scene.add(transitGroup);

    const railOnly = REAL_RAIL_CELLS.filter((r) => r.kind === 'rail');
    const tramOnly = REAL_RAIL_CELLS.filter((r) => r.kind === 'tram');

    const trainGeo = new THREE.BoxGeometry(0.45, 0.25, 0.72);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
    });
    const tramMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
    });

    const trainMeshes = [
      { mesh: new THREE.Mesh(trainGeo, railMat), arr: railOnly, idx: 0, speed: 4.5 },
      { mesh: new THREE.Mesh(trainGeo, railMat), arr: railOnly, idx: 40, speed: 4.0 },
      { mesh: new THREE.Mesh(trainGeo, railMat), arr: railOnly, idx: 80, speed: 5.0 },
      { mesh: new THREE.Mesh(trainGeo, tramMat), arr: tramOnly, idx: 0, speed: 3.0 },
    ];
    for (const tm of trainMeshes) {
      transitGroup.add(tm.mesh);
    }

    // Raycasting for Hover & Click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshesRef.current, false);
      if (hits.length > 0 && hits[0].object.userData?.tile) {
        setHoverInfo(hits[0].object.userData.tile as CityTile);
      } else {
        setHoverInfo(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshesRef.current, false);
      if (hits.length > 0 && hits[0].object.userData?.tile) {
        const t = hits[0].object.userData.tile as CityTile;
        const st = useSimulationStore.getState();
        const res = st.applyToolToTile(t.x, t.y);
        playGameSfx(res === 'build' ? 'build' : res === 'error' ? 'error' : 'click', st.muted);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Animation Loop
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      const delta = clock.getDelta();
      controls.update(delta);

      // Move trains & trams along real Sakai rails
      for (const tm of trainMeshes) {
        if (tm.arr.length === 0) continue;
        tm.idx = (tm.idx + tm.speed * delta) % tm.arr.length;
        const cell = tm.arr[Math.floor(tm.idx)];
        tm.mesh.position.set(cell.x - HALF + 0.5, 0.35, cell.y - HALF + 0.5);
      }

      // Project 7-ward 3D positions to HTML floating labels
      const w = container.clientWidth;
      const h = container.clientHeight;
      WARD_ANCHORS.forEach((wa, i) => {
        const el = labelRefs.current[i];
        if (!el) return;
        projVec.set(wa.x - HALF + 0.5, 2.8, wa.y - HALF + 0.5);
        projVec.project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        el.style.opacity = '1';
        el.style.transform = `translate(-50%, -50%) translate(${sx}px, ${sy}px)`;
      });

      composer.render();
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D Sakai City meshes whenever grid / heatmap / selection updates
  useEffect(() => {
    const group = cityGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children.pop()!;
      group.remove(child);
    }
    hitMeshesRef.current = [];

    const tileGeo = new THREE.BoxGeometry(0.96, 0.55, 0.96);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.42, 0.35, 4);
    const treeCrownGeo = new THREE.ConeGeometry(0.28, 0.65, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.25, 5);

    // Shared materials cache
    const matCache = new Map<string, THREE.Material>();
    const getMat = (key: string, color: number, emissive = 0x000000, emissiveIntensity = 0, roughness = 0.65) => {
      if (!matCache.has(key)) {
        matCache.set(
          key,
          new THREE.MeshStandardMaterial({
            color,
            emissive,
            emissiveIntensity,
            roughness,
            metalness: 0.15,
          })
        );
      }
      return matCache.get(key)!;
    };

    const selectedRingGeo = new THREE.BoxGeometry(1.0, 0.08, 1.0);
    const selectedMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = grid[y]?.[x];
        if (!tile) continue; // Only Sakai City cells!

        const wx = x - HALF + 0.5;
        const wz = y - HALF + 0.5;
        const heat = getHeatmapHex(tile, isoLayer);

        // 1. Base Earth Slab (creates true Sakai City 3D island silhouette!)
        let baseColor = 0x1e3a2f;
        if (heat !== null) baseColor = heat;
        else if (tile.type === 'sea') baseColor = 0x0284c7;
        else if (tile.type === 'river' || tile.type === 'moat') baseColor = 0x0ea5e9;
        else if (tile.type === 'road') baseColor = 0x334155;
        else if (tile.type === 'rail') baseColor = 0x292524;
        else if (tile.type === 'tram') baseColor = 0x44403c;
        else if (tile.type === 'park' || tile.type === 'kofun') baseColor = 0x166534;
        else if (tile.type === 'ind') baseColor = 0x27272a;
        else if (tile.type === 'vacant') baseColor = 0x475569;

        const baseMesh = new THREE.Mesh(
          tileGeo,
          getMat(`base_${baseColor}`, baseColor, 0, 0, tile.type === 'sea' ? 0.2 : 0.85)
        );
        baseMesh.position.set(wx, -0.275, wz);
        baseMesh.receiveShadow = true;
        baseMesh.userData = { tile };
        group.add(baseMesh);
        hitMeshesRef.current.push(baseMesh);

        // Selection highlight
        if (selectedTileCoord?.x === x && selectedTileCoord?.y === y) {
          const sel = new THREE.Mesh(selectedRingGeo, selectedMat);
          sel.position.set(wx, 0.04, wz);
          group.add(sel);
        }

        // 2. 3D Buildings, Transit, Parks & Landmarks
        const h = Math.max(0.2, tile.height * 0.85);
        if (tile.type === 'kofun') {
          const mound = new THREE.Mesh(boxGeo, getMat('kofun', 0x16a34a, 0x064e3b, 0.25));
          mound.scale.set(0.84, 0.75, 0.84);
          mound.position.set(wx, 0.375, wz);
          mound.castShadow = true;
          group.add(mound);
        } else if (tile.type === 'park') {
          const trunk = new THREE.Mesh(trunkGeo, getMat('trunk', 0x78350f));
          trunk.position.set(wx - 0.15, 0.12, wz - 0.1);
          group.add(trunk);
          const crown = new THREE.Mesh(treeCrownGeo, getMat('leaf', 0x22c55e));
          crown.position.set(wx - 0.15, 0.48, wz - 0.1);
          crown.castShadow = true;
          group.add(crown);

          const crown2 = new THREE.Mesh(treeCrownGeo, getMat('leaf2', 0x16a34a));
          crown2.scale.set(0.8, 0.8, 0.8);
          crown2.position.set(wx + 0.18, 0.38, wz + 0.16);
          crown2.castShadow = true;
          group.add(crown2);
        } else if (tile.type === 'public') {
          const bld = new THREE.Mesh(boxGeo, getMat('pub', 0xf8fafc, 0x334155, 0.15));
          bld.scale.set(0.72, h, 0.72);
          bld.position.set(wx, h / 2, wz);
          bld.castShadow = true;
          group.add(bld);

          const crown = new THREE.Mesh(boxGeo, getMat('pub_crown', 0x14b8a6, 0x0d9488, 1.1));
          crown.scale.set(0.55, 0.16, 0.55);
          crown.position.set(wx, h + 0.08, wz);
          group.add(crown);
        } else if (tile.type === 'station') {
          const stMesh = new THREE.Mesh(boxGeo, getMat('st', 0x38bdf8, 0x0284c7, 0.9));
          stMesh.scale.set(0.82, 0.65, 0.82);
          stMesh.position.set(wx, 0.325, wz);
          stMesh.castShadow = true;
          group.add(stMesh);
        } else if (tile.type === 'com_high' || tile.type === 'com_low') {
          const com = new THREE.Mesh(boxGeo, getMat('com', 0x2563eb, 0x1d4ed8, 0.35, 0.3));
          com.scale.set(0.7, h, 0.7);
          com.position.set(wx, h / 2, wz);
          com.castShadow = true;
          group.add(com);

          // Glowing rooftop beacon on tall commercial towers
          if (h > 1.4) {
            const beacon = new THREE.Mesh(boxGeo, getMat('beacon', 0x93c5fd, 0x60a5fa, 1.4));
            beacon.scale.set(0.45, 0.1, 0.45);
            beacon.position.set(wx, h + 0.05, wz);
            group.add(beacon);
          }
        } else if (tile.type === 'res_high') {
          const apt = new THREE.Mesh(boxGeo, getMat('apt', 0xcbd5e1, 0xfef08a, 0.22));
          apt.scale.set(0.66, h, 0.66);
          apt.position.set(wx, h / 2, wz);
          apt.castShadow = true;
          group.add(apt);
        } else if (tile.type === 'res_low') {
          const house = new THREE.Mesh(boxGeo, getMat('house', 0xe2e8f0));
          house.scale.set(0.5, 0.36, 0.5);
          house.position.set(wx, 0.18, wz);
          house.castShadow = true;
          group.add(house);

          const roof = new THREE.Mesh(roofGeo, getMat('roof', 0xea580c));
          roof.rotation.y = Math.PI / 4;
          roof.position.set(wx, 0.52, wz);
          roof.castShadow = true;
          group.add(roof);
        } else if (tile.type === 'ind') {
          const fac = new THREE.Mesh(boxGeo, getMat('ind', 0x78716c));
          fac.scale.set(0.76, h * 0.7, 0.76);
          fac.position.set(wx, (h * 0.7) / 2, wz);
          fac.castShadow = true;
          group.add(fac);

          const stack = new THREE.Mesh(trunkGeo, getMat('stack', 0xf59e0b, 0xd97706, 0.6));
          stack.scale.set(1.6, 2.2, 1.6);
          stack.position.set(wx + 0.2, h * 0.7 + 0.2, wz - 0.2);
          group.add(stack);
        } else if (tile.type === 'mobility') {
          const hub = new THREE.Mesh(boxGeo, getMat('mob', 0x2dd4bf, 0x14b8a6, 1.1));
          hub.scale.set(0.65, 0.55, 0.65);
          hub.position.set(wx, 0.275, wz);
          group.add(hub);
        } else if (tile.type === 'rail' || tile.type === 'tram') {
          const track = new THREE.Mesh(
            boxGeo,
            getMat(
              tile.type === 'tram' ? 'tram_track' : 'rail_track',
              tile.type === 'tram' ? 0xf59e0b : 0x94a3b8,
              tile.type === 'tram' ? 0xd97706 : 0x000000,
              tile.type === 'tram' ? 0.5 : 0
            )
          );
          track.scale.set(0.85, 0.06, 0.22);
          track.position.set(wx, 0.03, wz);
          group.add(track);
        }
      }
    }
  }, [grid, isoLayer, selectedTileCoord]);

  const activeToolMeta = BUILD_TOOLS.find((t) => t.id === activeTool);

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      <div ref={containerRef} className="w-full h-full" aria-label="堺市オンリー Three.js 3D都市シミュレーター" />

      {/* Projected 7-Ward Floating Labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {WARD_ANCHORS.map((wa, i) => (
          <div
            key={wa.name}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className="absolute top-0 left-0 px-2 py-0.5 rounded-md bg-slate-900/85 border border-teal-400/70 text-[11px] font-bold text-white shadow whitespace-nowrap transition-opacity"
          >
            {wa.name}
          </div>
        ))}
      </div>

      {/* Top-Left: Heatmap Layer Switcher */}
      <div className="absolute top-16 sm:top-3 left-2.5 sm:left-3 z-10 flex flex-wrap gap-1 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-lg">
        {(
          [
            { id: 'normal', label: '通常3D' },
            { id: 'value', label: '付加価値' },
            { id: 'aging', label: '高齢化' },
            { id: 'walk', label: '交通・回遊' },
          ] as { id: IsoLayer; label: string }[]
        ).map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setIsoLayer(l.id)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              isoLayer === l.id
                ? 'bg-teal-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {/* Top-Right: Smooth Camera Controls */}
      <div className="absolute top-16 sm:top-3 right-2.5 sm:right-3 z-10 flex items-center gap-1 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-lg">
        <button
          type="button"
          onClick={() => controlsRef.current?.rotate(-Math.PI / 4, 0, true)}
          title="左回転"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ⟲
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.rotate(Math.PI / 4, 0, true)}
          title="右回転"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ⟳
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.dolly(6, true)}
          title="拡大"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ＋
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current?.dolly(-6, true)}
          title="縮小"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          －
        </button>
        <button
          type="button"
          onClick={resetCamera}
          className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          中央
        </button>
      </div>

      {/* Desktop Hover Tooltip & Active Tool Pill */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-10 flex-col gap-1.5 pointer-events-none max-w-xs">
        {hoverInfo && (
          <div className="bg-slate-900/95 backdrop-blur border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg">
            <span className="font-bold text-teal-300 mr-1.5">[{hoverInfo.wardName}]</span>
            <span className="font-semibold">{hoverInfo.label}</span>
            <span className="text-slate-400 ml-1.5">
              価値:{hoverInfo.val} / 回遊:{hoverInfo.walk}
            </span>
          </div>
        )}
        <div className="bg-slate-900/85 backdrop-blur border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-slate-300">
          選択中: <strong className="text-amber-300">{activeToolMeta?.icon} {activeToolMeta?.name}</strong>
          （ドラッグ回転・右ドラッグ移動・クリック実行）
        </div>
      </div>

      {/* Mobile Horizontal Build Tool Bar */}
      <div className="sm:hidden absolute inset-x-2 bottom-[132px] z-10 flex items-center gap-1.5 overflow-x-auto py-1">
        {BUILD_TOOLS.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold shadow border transition ${
                active
                  ? 'bg-teal-600 border-teal-400 text-white'
                  : 'bg-slate-900/90 border-slate-700 text-slate-200'
              }`}
            >
              <span>{tool.icon}</span>
              <span>{tool.shortName}</span>
              {tool.cost > 0 && <span className="text-[10px] text-amber-300">{tool.cost}億</span>}
            </button>
          );
        })}
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-none absolute top-28 sm:top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900/95 border border-teal-400 text-xs font-bold text-white shadow-2xl whitespace-nowrap">
          {toastMessage}
        </div>
      )}

      {/* Reserve indicator badge bottom-right on desktop */}
      <div className="hidden sm:block absolute bottom-3 right-3 z-10 bg-slate-900/85 backdrop-blur border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-slate-300">
        基金残高: <span className="font-mono-num font-bold text-teal-300">{sim.reserve.toFixed(0)}億円</span>
      </div>
    </div>
  );
};
