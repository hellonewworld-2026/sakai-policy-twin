import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUILD_TOOLS,
  GRID_SIZE,
  type CityTile,
} from '../engine/cityGrid';
import { useSimulationStore, type IsoLayer } from '../store/useSimulationStore';

const BASE_TILE_W = 46;
const BASE_TILE_H = 23;

interface Vehicle {
  kind: 'rail' | 'tram' | 'shuttle';
  pos: number;
  dir: 1 | -1;
  speed: number;
}

// Web Audio SFX (zero external files)
let audioCtx: AudioContext | null = null;
function playSfx(kind: 'click' | 'build' | 'error' | 'year', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx && AC) audioCtx = new AC();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    if (kind === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (kind === 'build') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // ignore audio errors
  }
}

function rotateCoord(gx: number, gy: number, rot: number) {
  const n = GRID_SIZE - 1;
  if (rot === 1) return { rx: n - gy, ry: gx };
  if (rot === 2) return { rx: n - gx, ry: n - gy };
  if (rot === 3) return { rx: gy, ry: n - gx };
  return { rx: gx, ry: gy };
}

function invRotateCoord(rx: number, ry: number, rot: number) {
  const n = GRID_SIZE - 1;
  if (rot === 1) return { gx: ry, gy: n - rx };
  if (rot === 2) return { gx: n - rx, gy: n - ry };
  if (rot === 3) return { gx: n - ry, gy: rx };
  return { gx: rx, gy: ry };
}

function getHeatmapColor(tile: CityTile, layer: IsoLayer): string | null {
  if (layer === 'value') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return '#0c2d48';
    if (tile.val >= 80) return '#10b981';
    if (tile.val >= 65) return '#34d399';
    if (tile.val >= 45) return '#fbbf24';
    return '#ef4444';
  }
  if (layer === 'aging') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return '#0c2d48';
    if (tile.aging >= 36) return '#e11d48';
    if (tile.aging >= 26) return '#f97316';
    if (tile.aging >= 18) return '#facc15';
    return '#22c55e';
  }
  if (layer === 'walk') {
    if (tile.type === 'sea' || tile.type === 'river' || tile.type === 'moat') return '#0c2d48';
    if (tile.walk >= 80) return '#2563eb';
    if (tile.walk >= 65) return '#38bdf8';
    if (tile.walk >= 48) return '#94a3b8';
    return '#475569';
  }
  return null;
}

export const SakaiIsoMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const {
    grid,
    sim,
    activeTool,
    isoLayer,
    selectedTileCoord,
    muted,
    toastMessage,
    setActiveTool,
    setIsoLayer,
    applyToolToTile,
  } = useSimulationStore();

  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number; tile: CityTile } | null>(null);

  // Camera & Interaction Refs
  const camRef = useRef({ x: 0, y: 0, zoom: 0.9, rot: 0, initialized: false });
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
  });
  const vehiclesRef = useRef<Vehicle[]>([
    { kind: 'rail', pos: 3, dir: 1, speed: 0.045 },
    { kind: 'rail', pos: 18, dir: -1, speed: 0.04 },
    { kind: 'tram', pos: 5, dir: 1, speed: 0.025 },
    { kind: 'shuttle', pos: 8, dir: 1, speed: 0.032 },
  ]);

  const centerCamera = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    camRef.current.x = rect.width / 2;
    camRef.current.y = rect.width < 640 ? rect.height * 0.16 : rect.height * 0.12;
    camRef.current.zoom = rect.width < 640 ? 0.56 : 0.78;
    camRef.current.initialized = true;
  }, []);

  // Resize & initial center
  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(300, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!camRef.current.initialized) {
        centerCamera();
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [centerCamera]);

  // Keyboard Q/E camera rotation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'q' || e.key === 'Q') {
        camRef.current.rot = (camRef.current.rot + 3) % 4;
      } else if (e.key === 'e' || e.key === 'E') {
        camRef.current.rot = (camRef.current.rot + 1) % 4;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Screen <-> Grid math
  const gridToScreen = (gx: number, gy: number) => {
    const cam = camRef.current;
    const { rx, ry } = rotateCoord(gx, gy, cam.rot);
    const tw = BASE_TILE_W * cam.zoom;
    const th = BASE_TILE_H * cam.zoom;
    const sx = cam.x + (rx - ry) * (tw / 2);
    const sy = cam.y + (rx + ry) * (th / 2);
    return { sx, sy, tw, th };
  };

  const screenToGrid = (sx: number, sy: number) => {
    const cam = camRef.current;
    const tw = BASE_TILE_W * cam.zoom;
    const th = BASE_TILE_H * cam.zoom;
    const dx = sx - cam.x;
    const dy = sy - cam.y;
    const rx = Math.floor((dx / (tw / 2) + dy / (th / 2)) / 2);
    const ry = Math.floor((dy / (th / 2) - dx / (tw / 2)) / 2);
    if (rx < 0 || rx >= GRID_SIZE || ry < 0 || ry >= GRID_SIZE) return null;
    return invRotateCoord(rx, ry, cam.rot);
  };

  // Animation loop
  useEffect(() => {
    let rafId = 0;

    const drawDiamond = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      tw: number,
      th: number,
      fill: string,
      stroke?: string
    ) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + tw / 2, cy + th / 2);
      ctx.lineTo(cx, cy + th);
      ctx.lineTo(cx - tw / 2, cy + th / 2);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    };

    const drawIsoBox = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      tw: number,
      th: number,
      hPx: number,
      topCol: string,
      leftCol: string,
      rightCol: string,
      scale = 0.74,
      windows = false,
      zoom = 1
    ) => {
      const hw = (tw / 2) * scale;
      const hh = (th / 2) * scale;
      const baseY = cy + th / 2;

      // Top
      ctx.beginPath();
      ctx.moveTo(cx, baseY - hh - hPx);
      ctx.lineTo(cx + hw, baseY - hPx);
      ctx.lineTo(cx, baseY + hh - hPx);
      ctx.lineTo(cx - hw, baseY - hPx);
      ctx.closePath();
      ctx.fillStyle = topCol;
      ctx.fill();

      // Left
      ctx.beginPath();
      ctx.moveTo(cx - hw, baseY - hPx);
      ctx.lineTo(cx, baseY + hh - hPx);
      ctx.lineTo(cx, baseY + hh);
      ctx.lineTo(cx - hw, baseY);
      ctx.closePath();
      ctx.fillStyle = leftCol;
      ctx.fill();

      // Right
      ctx.beginPath();
      ctx.moveTo(cx + hw, baseY - hPx);
      ctx.lineTo(cx, baseY + hh - hPx);
      ctx.lineTo(cx, baseY + hh);
      ctx.lineTo(cx + hw, baseY);
      ctx.closePath();
      ctx.fillStyle = rightCol;
      ctx.fill();

      // Lit windows
      if (windows && hPx > 12) {
        const floors = Math.min(6, Math.floor(hPx / 6.5));
        ctx.fillStyle = 'rgba(254, 249, 195, 0.78)';
        for (let f = 1; f <= floors; f++) {
          const wy = baseY - f * (hPx / (floors + 1));
          ctx.fillRect(cx - hw * 0.65, wy, hw * 0.22, 2 * zoom);
          ctx.fillRect(cx - hw * 0.32, wy + 1.2 * zoom, hw * 0.2, 2 * zoom);
          ctx.fillRect(cx + hw * 0.14, wy + 1.2 * zoom, hw * 0.2, 2 * zoom);
          ctx.fillRect(cx + hw * 0.44, wy, hw * 0.22, 2 * zoom);
        }
      }
    };

    const drawTree = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(cx - r * 0.2, cy - r * 0.45, r * 0.4, r * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.9, r, 0, Math.PI * 2);
      ctx.fillStyle = '#15803d';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 1.15, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
    };

    const render = (timeMs: number) => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = container.getBoundingClientRect();
      const cam = camRef.current;
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Clean dark night-blueprint sky gradient (Sakai-only diorama stage)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, rect.height);
      bgGrad.addColorStop(0, '#070b14');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      const shimmer = Math.sin(timeMs * 0.003) * 0.07;

      // Update animated transit vehicles
      for (const v of vehiclesRef.current) {
        v.pos += v.dir * v.speed;
        if (v.pos > GRID_SIZE - 2) {
          v.pos = GRID_SIZE - 2;
          v.dir = -1;
        } else if (v.pos < 2) {
          v.pos = 2;
          v.dir = 1;
        }
      }

      // Painter's algorithm across rotated 28x28 Sakai City grid
      for (let ry = 0; ry < GRID_SIZE; ry++) {
        for (let rx = 0; rx < GRID_SIZE; rx++) {
          const { gx, gy } = invRotateCoord(rx, ry, cam.rot);
          const tile = grid[gy]?.[gx];
          if (!tile) continue;

          const { sx, sy, tw, th } = gridToScreen(gx, gy);
          const heat = getHeatmapColor(tile, isoLayer);

          // Ground tile
          let groundFill = '#1e293b';
          if (heat) {
            groundFill = heat;
          } else if (tile.type === 'sea') {
            groundFill = `rgba(14, 116, 144, ${0.88 + shimmer})`;
          } else if (tile.type === 'river' || tile.type === 'moat') {
            groundFill = `rgba(2, 132, 199, ${0.86 + shimmer})`;
          } else if (tile.type === 'road') {
            groundFill = '#334155';
          } else if (tile.type === 'rail') {
            groundFill = '#292524';
          } else if (tile.type === 'tram') {
            groundFill = '#3f3f46';
          } else if (tile.type === 'park' || tile.type === 'kofun') {
            groundFill = '#14532d';
          } else if (tile.type === 'vacant') {
            groundFill = '#475569';
          } else if (tile.type === 'ind') {
            groundFill = '#27272a';
          } else {
            groundFill = '#1e3a2f'; // subtle urban turf
          }

          drawDiamond(ctx, sx, sy, tw, th, groundFill, 'rgba(15, 23, 42, 0.45)');

          // Road markings
          if (!heat && tile.type === 'road') {
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
            ctx.lineWidth = Math.max(1, 1.3 * cam.zoom);
            ctx.setLineDash([3 * cam.zoom, 3 * cam.zoom]);
            ctx.beginPath();
            ctx.moveTo(sx - tw * 0.22, sy + th * 0.28);
            ctx.lineTo(sx + tw * 0.22, sy + th * 0.72);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Rail / Tram tracks
          if (!heat && (tile.type === 'rail' || tile.type === 'tram')) {
            ctx.strokeStyle = tile.type === 'tram' ? '#f59e0b' : '#cbd5e1';
            ctx.lineWidth = Math.max(1.2, 1.8 * cam.zoom);
            ctx.beginPath();
            ctx.moveTo(sx - tw * 0.25, sy + th * 0.75);
            ctx.lineTo(sx + tw * 0.25, sy + th * 0.25);
            ctx.stroke();
          }

          // Structures & 2.5D Buildings
          const hPx = tile.height * 16 * cam.zoom;
          if (tile.type === 'kofun') {
            // Iconic Mozu Kofun green keyhole mound
            drawIsoBox(ctx, sx, sy, tw, th, hPx * 0.85, '#16a34a', '#15803d', '#166534', 0.82, false, cam.zoom);
            drawTree(ctx, sx - tw * 0.12, sy + th * 0.35 - hPx * 0.7, 3.8 * cam.zoom);
            drawTree(ctx, sx + tw * 0.12, sy + th * 0.45 - hPx * 0.7, 3.5 * cam.zoom);
          } else if (tile.type === 'park') {
            drawTree(ctx, sx - tw * 0.15, sy + th * 0.5, 4.2 * cam.zoom);
            drawTree(ctx, sx + tw * 0.15, sy + th * 0.55, 3.6 * cam.zoom);
          } else if (tile.type === 'public') {
            // Public / City Hall / Hospital (crisp white/teal civic tower)
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#f8fafc', '#cbd5e1', '#94a3b8', 0.76, true, cam.zoom);
            // Teal civic crown
            drawIsoBox(ctx, sx, sy - hPx, tw, th, 3 * cam.zoom, '#0d9488', '#0f766e', '#115e59', 0.55, false, cam.zoom);
          } else if (tile.type === 'station') {
            // Transit station with blue roof canopy
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#38bdf8', '#0284c7', '#0369a1', 0.8, false, cam.zoom);
          } else if (tile.type === 'com_high') {
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#60a5fa', '#2563eb', '#1d4ed8', 0.72, true, cam.zoom);
          } else if (tile.type === 'com_low') {
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#93c5fd', '#3b82f6', '#2563eb', 0.68, true, cam.zoom);
          } else if (tile.type === 'res_high') {
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#e2e8f0', '#94a3b8', '#64748b', 0.68, true, cam.zoom);
          } else if (tile.type === 'res_low') {
            // Cute gabled-look house block
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#f97316', '#cbd5e1', '#94a3b8', 0.48, false, cam.zoom);
          } else if (tile.type === 'ind') {
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#fbbf24', '#78716c', '#57534e', 0.76, false, cam.zoom);
          } else if (tile.type === 'mobility') {
            drawIsoBox(ctx, sx, sy, tw, th, hPx, '#2dd4bf', '#0d9488', '#0f766e', 0.64, false, cam.zoom);
          }

          // Hover or Selected highlight
          const isSelected = selectedTileCoord?.x === gx && selectedTileCoord?.y === gy;
          const isHovered = hoverInfo?.x === gx && hoverInfo?.y === gy;
          if (isSelected || isHovered) {
            drawDiamond(
              ctx,
              sx,
              sy,
              tw,
              th,
              isSelected ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255, 255, 255, 0.16)',
              isSelected ? '#facc15' : '#ffffff'
            );
          }
        }
      }

      // Draw animated public transit vehicles (Nankai Rail, Hankai Tram, MaaS Shuttle)
      for (const v of vehiclesRef.current) {
        const vx = v.kind === 'rail' ? 5 : v.kind === 'tram' ? 7 : Math.round(v.pos);
        const vy = v.kind === 'shuttle' ? 6 : Math.round(v.pos);
        const { sx, sy, th } = gridToScreen(vx, vy);
        ctx.fillStyle = v.kind === 'tram' ? '#f59e0b' : v.kind === 'rail' ? '#38bdf8' : '#34d399';
        ctx.beginPath();
        ctx.arc(sx, sy + th / 2, 3.5 * cam.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Draw 7-Ward Floating Name Badges directly on the Sakai diorama
      const wardAnchors: { name: string; x: number; y: number }[] = [
        { name: '堺区', x: 9, y: 6 },
        { name: '北区', x: 17, y: 5 },
        { name: '西区', x: 6, y: 15 },
        { name: '中区', x: 13, y: 15 },
        { name: '東区', x: 18, y: 15 },
        { name: '美原区', x: 24, y: 14 },
        { name: '南区', x: 14, y: 23 },
      ];

      ctx.font = `700 ${Math.max(10, Math.round(11.5 * cam.zoom))}px "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const wa of wardAnchors) {
        const { sx, sy } = gridToScreen(wa.x, wa.y);
        const ly = sy - 26 * cam.zoom;
        const w = ctx.measureText(wa.name).width + 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        ctx.roundRect(sx - w / 2, ly - 10, w, 20, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(wa.name, sx, ly);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [grid, isoLayer, selectedTileCoord, hoverInfo]);

  // Pointer & Wheel Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: camRef.current.x,
      camStartY: camRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        dragRef.current.moved = true;
      }
      camRef.current.x = dragRef.current.camStartX + dx;
      camRef.current.y = dragRef.current.camStartY + dy;
      return;
    }

    const coord = screenToGrid(sx, sy);
    if (coord && grid[coord.gy]?.[coord.gx]) {
      setHoverInfo({ x: coord.gx, y: coord.gy, tile: grid[coord.gy][coord.gx] });
    } else {
      setHoverInfo(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const coord = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
    if (coord) {
      const result = applyToolToTile(coord.gx, coord.gy);
      playSfx(result === 'build' ? 'build' : result === 'error' ? 'error' : 'click', muted);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.1 : 0.9;
    camRef.current.zoom = Math.min(1.8, Math.max(0.4, camRef.current.zoom * delta));
  };

  const activeToolMeta = BUILD_TOOLS.find((t) => t.id === activeTool);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          setHoverInfo(null);
        }}
        onWheel={handleWheel}
        className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="堺市オンリー 2.5Dアイソメトリック都市経営マップ"
      />

      {/* Top-Left: Heatmap Layer Switcher */}
      <div className="absolute top-16 sm:top-3 left-2.5 sm:left-3 z-10 flex flex-wrap gap-1 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-lg">
        {(
          [
            { id: 'normal', label: '通常2.5D' },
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

      {/* Top-Right: Camera Rotate & Zoom Controls */}
      <div className="absolute top-16 sm:top-3 right-2.5 sm:right-3 z-10 flex items-center gap-1 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-xl p-1 shadow-lg">
        <button
          type="button"
          onClick={() => {
            camRef.current.rot = (camRef.current.rot + 3) % 4;
          }}
          title="左90度回転 (Q)"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ⟲
        </button>
        <button
          type="button"
          onClick={() => {
            camRef.current.rot = (camRef.current.rot + 1) % 4;
          }}
          title="右90度回転 (E)"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ⟳
        </button>
        <button
          type="button"
          onClick={() => {
            camRef.current.zoom = Math.min(1.8, camRef.current.zoom * 1.15);
          }}
          title="拡大"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          ＋
        </button>
        <button
          type="button"
          onClick={() => {
            camRef.current.zoom = Math.max(0.4, camRef.current.zoom * 0.85);
          }}
          title="縮小"
          className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          －
        </button>
        <button
          type="button"
          onClick={centerCamera}
          className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          中央
        </button>
      </div>

      {/* Desktop Hover Tooltip & Active Tool Pill */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-10 flex-col gap-1.5 pointer-events-none max-w-xs">
        {hoverInfo && (
          <div className="bg-slate-900/95 backdrop-blur border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 shadow-lg">
            <span className="font-bold text-teal-300 mr-1.5">[{hoverInfo.tile.wardName}]</span>
            <span className="font-semibold">{hoverInfo.tile.label}</span>
            <span className="text-slate-400 ml-1.5">
              価値:{hoverInfo.tile.val} / 回遊:{hoverInfo.tile.walk}
            </span>
          </div>
        )}
        <div className="bg-slate-900/85 backdrop-blur border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-slate-300">
          選択中: <strong className="text-amber-300">{activeToolMeta?.icon} {activeToolMeta?.name}</strong>
          （ドラッグ移動 / Q・E回転 / クリック実行）
        </div>
      </div>

      {/* Mobile Horizontal Build Tool Bar (right above bottom dock) */}
      <div className="sm:hidden absolute inset-x-2 bottom-[132px] z-10 flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar">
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
