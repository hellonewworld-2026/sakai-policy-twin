import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { ColumnLayer, GeoJsonLayer, TextLayer } from '@deck.gl/layers';
import { Box, ExternalLink, Layers, MapPin, School } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import type { MapLayer, WardId } from '../types/simulation';

const LAYER_LABELS: Record<MapLayer, { title: string; legendLow: string; legendHigh: string }> = {
  econ: { title: '商業・民間投資（青いビル群が成長）', legendLow: '低', legendHigh: '高成長' },
  pop: { title: '居住人口動態（緑・ティール住宅街）', legendLow: '減少', legendHigh: '維持・増' },
  health: { title: '健康長寿・医療福祉', legendLow: '要予防', legendHigh: '健康長寿' },
  infra: { title: '防災・インフラ耐久', legendLow: '老朽化', legendHigh: '高耐久' },
};

interface SimBuilding {
  position: [number, number];
  wardId: WardId;
  zone: 'R' | 'C' | 'I' | 'P' | 'L'; // Residential, Commercial, Industrial, Park, Landmark
  baseHeight: number;
  label?: string;
}

// Deterministic pseudo-random helper for SimCity-style 2.5D block layout per ward
function seededOffset(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function interpolateColor(t: number, palette: [number, number, number][]): [number, number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  const idx = clamped * (palette.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(palette.length - 1, lo + 1);
  const f = idx - lo;
  return [
    Math.round(palette[lo][0] + (palette[hi][0] - palette[lo][0]) * f),
    Math.round(palette[lo][1] + (palette[hi][1] - palette[lo][1]) * f),
    Math.round(palette[lo][2] + (palette[hi][2] - palette[lo][2]) * f),
    220,
  ];
}

export const SakaiMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);

  const [wardsGeo, setWardsGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [districtsGeo, setDistrictsGeo] = useState<GeoJSON.FeatureCollection | null>(null);

  const {
    sim,
    mapLayer,
    mapGranularity,
    use3DBuildings,
    useAerial,
    selectedWardId,
    selectedDistrict,
    setMapLayer,
    setMapGranularity,
    setUse3DBuildings,
    setUseAerial,
    selectWard,
    selectDistrict,
  } = useSimulationStore();

  // Default to 2.5D isometric view on BOTH PC and Mobile
  useEffect(() => {
    setUse3DBuildings(true);
  }, [setUse3DBuildings]);

  // Fetch grounded GeoJSON datasets
  useEffect(() => {
    fetch('./data/sakai_wards.geojson')
      .then((r) => r.json())
      .then((d) => setWardsGeo(d))
      .catch(() => {});

    fetch('./data/sakai_elementary_districts.geojson')
      .then((r) => r.json())
      .then((d) => setDistrictsGeo(d))
      .catch(() => {});
  }, []);

  // Initialize MapLibre with clean SimCity-friendly water/land contrast
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          gsi_pale: {
            type: 'raster',
            tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '地理院タイル（国土地理院）',
          },
          gsi_photo: {
            type: 'raster',
            tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'],
            tileSize: 256,
            attribution: '全国最新写真（国土地理院）',
          },
        },
        layers: [
          {
            id: 'sim-ocean-bg',
            type: 'background',
            paint: { 'background-color': '#38BDF8' },
          },
          {
            id: 'base-pale',
            type: 'raster',
            source: 'gsi_pale',
            paint: { 'raster-opacity': 0.55, 'raster-saturation': -0.2 },
            layout: { visibility: 'visible' },
          },
          {
            id: 'base-photo',
            type: 'raster',
            source: 'gsi_photo',
            paint: { 'raster-opacity': 0.85 },
            layout: { visibility: 'none' },
          },
        ],
      },
      center: [135.495, 34.536],
      zoom: window.innerWidth < 640 ? 10.9 : 11.6,
      pitch: 46,
      bearing: -18,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as maplibregl.IControl);

    mapRef.current = map;
    overlayRef.current = overlay;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    try {
      map.setLayoutProperty('base-pale', 'visibility', useAerial ? 'none' : 'visible');
      map.setLayoutProperty('base-photo', 'visibility', useAerial ? 'visible' : 'none');
    } catch {
      // ignore
    }
  }, [useAerial]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: use3DBuildings ? 46 : 0, bearing: use3DBuildings ? -18 : 0, duration: 450 });
  }, [use3DBuildings]);

  // Center map on selected ward
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedWardId) return;
    const w = sim.wards.find((x) => x.id === selectedWardId);
    if (!w) return;
    const isMobile = window.innerWidth < 640;
    map.easeTo({
      center: [w.lng, w.lat],
      zoom: mapGranularity === 'districts' ? 12.6 : 12.2,
      offset: [0, isMobile ? -40 : 0],
      duration: 500,
    });
  }, [selectedWardId, mapGranularity, sim.wards]);

  // Generate SimCity-style 2.5D procedural city blocks inside each ward
  const simBuildings = useMemo<SimBuilding[]>(() => {
    const list: SimBuilding[] = [];
    sim.wards.forEach((w, wIdx) => {
      // 18 square 2.5D blocks per ward (R, C, I, P zones)
      const count = 18;
      for (let i = 0; i < count; i++) {
        const seed = wIdx * 100 + i;
        const dx = (seededOffset(seed) - 0.5) * 0.026;
        const dy = (seededOffset(seed + 50) - 0.5) * 0.022;
        const zoneRoll = seededOffset(seed + 13);
        const zone: SimBuilding['zone'] =
          w.id === 'sakai' && i < 6
            ? 'C'
            : w.id === 'nishi' && i < 6
            ? 'I'
            : zoneRoll < 0.45
            ? 'R'
            : zoneRoll < 0.72
            ? 'C'
            : zoneRoll < 0.88
            ? 'I'
            : 'P';
        list.push({
          position: [w.lng + dx, w.lat + dy],
          wardId: w.id,
          zone,
          baseHeight: 80 + seededOffset(seed + 29) * 260,
        });
      }
    });

    // Special Landmark Towers (SimCity Rewards / Landmarks)
    if (sim.specials.mozu_night_tourism) {
      list.push({ position: [135.4875, 34.5545], wardId: 'sakai', zone: 'L', baseHeight: 750, label: '百舌鳥古墳' });
    }
    if (sim.specials.deregulation_maas) {
      list.push({ position: [135.4828, 34.5735], wardId: 'sakai', zone: 'L', baseHeight: 950, label: '堺東MaaS' });
    }
    if (sim.specials.senboku_renewal) {
      list.push({ position: [135.505, 34.482], wardId: 'minami', zone: 'L', baseHeight: 820, label: '泉北再生' });
    }
    if (sim.specials.bay_carbon_neutral) {
      list.push({ position: [135.432, 34.545], wardId: 'nishi', zone: 'L', baseHeight: 860, label: '臨海DX' });
    }

    return list;
  }, [sim.wards, sim.specials]);

  // Build deck.gl 2.5D SimCity layers
  const deckLayers = useMemo(() => {
    const layers = [];
    const wardMap = new Map(sim.wards.map((w) => [w.id, w]));

    // Vibrant SimCity-style zone colors
    const colorPalette: [number, number, number][] =
      mapLayer === 'econ'
        ? [
            [187, 247, 208],
            [96, 165, 250],
            [37, 99, 235],
          ]
        : mapLayer === 'pop'
        ? [
            [254, 215, 170],
            [134, 239, 172],
            [16, 185, 129],
          ]
        : mapLayer === 'health'
        ? [
            [253, 230, 138],
            [94, 234, 212],
            [13, 148, 136],
          ]
        : [
            [252, 165, 165],
            [253, 224, 71],
            [56, 189, 248],
          ];

    // 1. Ward Terrain Slabs (2.5D Diorama Base)
    if (mapGranularity === 'wards' && wardsGeo) {
      layers.push(
        new GeoJsonLayer({
          id: 'sakai-wards-slab',
          data: wardsGeo,
          pickable: true,
          stroked: true,
          filled: true,
          extruded: use3DBuildings,
          lineWidthMinPixels: 2.5,
          getLineColor: (f: GeoJSON.Feature) => {
            const id = f.properties?.id as WardId;
            return id === selectedWardId ? [250, 204, 21, 255] : [15, 23, 42, 210];
          },
          getFillColor: (f: GeoJSON.Feature) => {
            const id = f.properties?.id as WardId;
            const w = wardMap.get(id);
            if (!w) return [187, 247, 208, 200];
            let norm = 0.5;
            if (mapLayer === 'econ') norm = (w.priv - 12) / 70;
            else if (mapLayer === 'pop') norm = ((w.pop - w.initPop) / w.initPop + 0.12) / 0.22;
            else if (mapLayer === 'health') norm = (w.hle - 72.5) / 4.5;
            else if (mapLayer === 'infra') norm = (w.durability - 55) / 35;
            return interpolateColor(norm, colorPalette);
          },
          getElevation: (f: GeoJSON.Feature) => {
            if (!use3DBuildings) return 0;
            const id = f.properties?.id as WardId;
            return id === selectedWardId ? 140 : 60;
          },
          updateTriggers: {
            getFillColor: [sim.wards, mapLayer],
            getElevation: [selectedWardId, use3DBuildings],
            getLineColor: [selectedWardId],
          },
          onClick: (info: { object?: GeoJSON.Feature }) => {
            const id = info.object?.properties?.id as WardId | undefined;
            if (id) selectWard(id);
          },
        })
      );
    }

    // 2. 92 School Districts Layer
    if (mapGranularity === 'districts' && districtsGeo) {
      layers.push(
        new GeoJsonLayer({
          id: 'sakai-districts-layer',
          data: districtsGeo,
          pickable: true,
          stroked: true,
          filled: true,
          extruded: use3DBuildings,
          lineWidthMinPixels: 1.2,
          getLineColor: (f: GeoJSON.Feature) =>
            f.properties?.id === selectedDistrict?.id ? [250, 204, 21, 255] : [15, 23, 42, 160],
          getFillColor: (f: GeoJSON.Feature) => {
            const p = f.properties ?? {};
            const wardState = wardMap.get(p.wardId as WardId);
            const popRatio = wardState ? wardState.pop / wardState.initPop : 1;
            let norm = 0.5;
            if (mapLayer === 'econ') norm = Math.min(1, ((p.density ?? 5000) / 15000) * (wardState ? wardState.priv / 40 : 1));
            else if (mapLayer === 'pop') norm = ((p.childRate ?? 10) / 16) * popRatio;
            else if (mapLayer === 'health') norm = 1 - ((p.agingRate ?? 28) - 18) / 28;
            else if (mapLayer === 'infra') norm = Math.min(1, ((p.shelter ?? 2) + (p.park ?? 5)) / 25);
            return interpolateColor(norm, colorPalette);
          },
          getElevation: (f: GeoJSON.Feature) => {
            if (!use3DBuildings) return 0;
            const p = f.properties ?? {};
            return Math.min(1200, (p.pop ?? 3000) * 0.06);
          },
          updateTriggers: {
            getFillColor: [sim.wards, mapLayer],
            getElevation: [use3DBuildings],
            getLineColor: [selectedDistrict?.id],
          },
          onClick: (info: { object?: GeoJSON.Feature }) => {
            const p = info.object?.properties;
            if (p) {
              selectDistrict({
                id: String(p.id),
                name: String(p.name),
                ward: String(p.ward),
                wardId: p.wardId as WardId,
                pop: Number(p.pop),
                agingRate: Number(p.agingRate),
                childRate: Number(p.childRate),
                density: Number(p.density),
                childcare: Number(p.childcare),
                kaigo: Number(p.kaigo),
                med: Number(p.med),
                shelter: Number(p.shelter),
                park: Number(p.park),
                lat: Number(p.lat),
                lng: Number(p.lng),
              });
            }
          },
        })
      );
    }

    // 3. SNES SimCity-style 2.5D Isometric Buildings (Square Columns!)
    if (use3DBuildings && mapGranularity === 'wards') {
      layers.push(
        new ColumnLayer<SimBuilding>({
          id: 'simcity-25d-buildings',
          data: simBuildings,
          diskResolution: 4, // Square SimCity-style pixel blocks!
          angle: 45,
          radius: 145,
          extruded: true,
          pickable: true,
          elevationScale: 1,
          getPosition: (d) => d.position,
          getFillColor: (d) => {
            if (d.zone === 'L') return [250, 204, 21, 255]; // Gold Landmark
            if (d.zone === 'C') return [37, 99, 235, 240];  // SimCity Commercial Blue
            if (d.zone === 'I') return [245, 158, 11, 235]; // SimCity Industrial Amber
            if (d.zone === 'P') return [22, 163, 74, 235];  // SimCity Park Green
            return [20, 184, 166, 235];                     // SimCity Residential Teal/Green
          },
          getElevation: (d) => {
            const w = wardMap.get(d.wardId);
            if (!w) return d.baseHeight;
            const econScale = 0.7 + (w.priv / 45) * 0.9;
            const popScale = 0.65 + (w.pop / w.initPop) * 0.5;
            if (d.zone === 'L') return d.baseHeight;
            if (d.zone === 'P') return 65;
            if (d.zone === 'C') return Math.round(d.baseHeight * econScale * 1.45);
            return Math.round(d.baseHeight * popScale);
          },
          updateTriggers: {
            getElevation: [sim.wards, sim.specials],
          },
          onClick: (info: { object?: SimBuilding }) => {
            if (info.object?.wardId) selectWard(info.object.wardId);
          },
        })
      );
    }

    // 4. Always-Readable Ward Labels on Map
    layers.push(
      new TextLayer({
        id: 'ward-labels-layer',
        data: sim.wards,
        pickable: true,
        getPosition: (w) => [w.lng, w.lat, use3DBuildings ? 520 : 10],
        getText: (w) => `${w.name}\n${(w.pop / 10000).toFixed(1)}万人`,
        getSize: 13,
        getColor: [15, 23, 42, 255],
        getBackgroundColor: [255, 255, 255, 230],
        background: true,
        backgroundPadding: [6, 3],
        fontWeight: 700,
        fontFamily: 'Noto Sans JP, sans-serif',
        getTextAnchor: 'middle',
        getAlignmentBaseline: 'center',
        onClick: (info: { object?: { id: WardId } }) => {
          if (info.object?.id) selectWard(info.object.id);
        },
      })
    );

    return layers;
  }, [
    wardsGeo,
    districtsGeo,
    simBuildings,
    mapGranularity,
    mapLayer,
    use3DBuildings,
    sim.wards,
    sim.specials,
    selectedWardId,
    selectedDistrict,
    selectWard,
    selectDistrict,
  ]);

  useEffect(() => {
    overlayRef.current?.setProps({ layers: deckLayers });
  }, [deckLayers]);

  const activeWard = sim.wards.find((w) => w.id === selectedWardId) ?? null;
  const layerMeta = LAYER_LABELS[mapLayer];

  return (
    <div className="relative w-full h-full bg-sky-400 overflow-hidden">
      <div ref={containerRef} className="w-full h-full" aria-label="堺市 2.5D政策シミュレーター地図" />

      {/* Map Controls Top-Left */}
      <div className="absolute top-16 sm:top-3 left-2.5 sm:left-3 z-10 flex flex-col gap-1.5 max-w-[calc(100vw-60px)] sm:max-w-xs">
        <div className="flex flex-wrap items-center gap-1 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-slate-300">
          <button
            type="button"
            onClick={() => setMapGranularity('wards')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mapGranularity === 'wards' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            7区
          </button>
          <button
            type="button"
            onClick={() => setMapGranularity('districts')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mapGranularity === 'districts' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <School className="w-3.5 h-3.5" />
            92校区
          </button>
          <div className="h-4 w-px bg-slate-200 mx-0.5" />
          <button
            type="button"
            onClick={() => setUse3DBuildings(!use3DBuildings)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              use3DBuildings ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            2.5D
          </button>
          <button
            type="button"
            onClick={() => setUseAerial(!useAerial)}
            className={`px-2 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              useAerial ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            航空
          </button>
        </div>

        {/* Layer Selector */}
        <div className="flex flex-wrap gap-1 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-md border border-slate-300">
          {(Object.keys(LAYER_LABELS) as MapLayer[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setMapLayer(l)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mapLayer === l ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {l === 'econ' ? '商業・投資' : l === 'pop' ? '人口' : l === 'health' ? '健康' : '防災'}
            </button>
          ))}
        </div>

        {/* SimCity Zone Legend (Desktop) */}
        <div className="hidden sm:block bg-white/92 backdrop-blur-md px-3 py-2 rounded-xl shadow border border-slate-300 text-[11px]">
          <div className="font-bold text-slate-800 mb-1">{layerMeta.title}</div>
          <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 inline-block bg-teal-500 rounded-xs" />住宅</span>
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 inline-block bg-blue-600 rounded-xs" />商業</span>
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 inline-block bg-amber-500 rounded-xs" />産業</span>
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 inline-block bg-green-600 rounded-xs" />公園</span>
            <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 inline-block bg-yellow-400 rounded-xs" />特区</span>
          </div>
        </div>
      </div>

      {/* Selected Ward / District Floating Card */}
      {(selectedDistrict || activeWard) && (
        <div className="hidden sm:block absolute bottom-4 left-3 z-10 w-80 bg-white/95 backdrop-blur-md rounded-xl shadow-xl border-2 border-slate-800 p-3.5">
          {selectedDistrict ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                    {selectedDistrict.ward}・小学校区
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{selectedDistrict.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => selectDistrict(null)}
                  className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2.5 text-xs">
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">校区人口</div>
                  <div className="font-mono-num font-bold">{selectedDistrict.pop.toLocaleString()}</div>
                </div>
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">高齢化率</div>
                  <div className="font-mono-num font-bold">{selectedDistrict.agingRate}%</div>
                </div>
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">年少人口率</div>
                  <div className="font-mono-num font-bold">{selectedDistrict.childRate}%</div>
                </div>
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">保育施設</div>
                  <div className="font-mono-num font-bold">{selectedDistrict.childcare}件</div>
                </div>
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">介護/医療</div>
                  <div className="font-mono-num font-bold">
                    {selectedDistrict.kaigo}/{selectedDistrict.med}
                  </div>
                </div>
                <div className="bg-slate-50 p-1.5 rounded">
                  <div className="text-[10px] text-slate-500">避難所/公園</div>
                  <div className="font-mono-num font-bold">
                    {selectedDistrict.shelter}/{selectedDistrict.park}
                  </div>
                </div>
              </div>
              <div className="mt-2.5">
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedDistrict.lat},${selectedDistrict.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  <MapPin className="w-3 h-3" />
                  Street Viewで現地確認
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </>
          ) : activeWard ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                    {sim.year}年度・行政区 ({activeWard.ground.schoolCount}小学校区)
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{activeWard.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => selectWard(null)}
                  className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2.5 text-xs">
                <div className="bg-slate-50 p-2 rounded">
                  <div className="text-[10px] text-slate-500">推計人口（基準比）</div>
                  <div className="font-mono-num font-bold">
                    {activeWard.pop.toLocaleString()}人
                    <span className="text-[10px] ml-1 text-slate-500">
                      ({(((activeWard.pop - activeWard.initPop) / activeWard.initPop) * 100).toFixed(1)}%)
                    </span>
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <div className="text-[10px] text-slate-500">民間投資波及</div>
                  <div className="font-mono-num font-bold text-blue-700">{activeWard.priv.toFixed(1)}億円</div>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <div className="text-[10px] text-slate-500">健康寿命 / 高齢化率</div>
                  <div className="font-mono-num font-bold">
                    {activeWard.hle.toFixed(1)}歳 / {activeWard.ground.agingRate}%
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded">
                  <div className="text-[10px] text-slate-500">保育/介護/避難所</div>
                  <div className="font-mono-num font-bold">
                    {activeWard.ground.childcareCount}/{activeWard.ground.kaigoCount}/{activeWard.ground.shelterCount}
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${activeWard.lat},${activeWard.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  <MapPin className="w-3 h-3" />
                  Street View
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setMapGranularity('districts')}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  92校区を表示 →
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
};
