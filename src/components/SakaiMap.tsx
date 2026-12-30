import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import { Box, ExternalLink, Layers, MapPin, Play, School } from 'lucide-react';
import { TIMELINE } from '../data/wardsData';
import { useSimulationStore } from '../store/useSimulationStore';
import type { MapLayer, WardId } from '../types/simulation';

const LAYER_LABELS: Record<MapLayer, { title: string; unit: string; legendLow: string; legendHigh: string }> = {
  econ: {
    title: '民間投資・経済活力',
    unit: '億円',
    legendLow: '低（10億〜）',
    legendHigh: '高（70億〜）',
  },
  pop: {
    title: '人口動態（基準比）',
    unit: '%',
    legendLow: '減少傾向',
    legendHigh: '維持・増加',
  },
  health: {
    title: '健康寿命・高齢化',
    unit: '歳 / %',
    legendLow: '要予防（高齢化高）',
    legendHigh: '健康長寿・若年層多',
  },
  infra: {
    title: '防災・インフラ耐久',
    unit: 'pt',
    legendLow: '更新急務 (<70)',
    legendHigh: '高耐久 (80+)',
  },
};

function interpolateColor(t: number, palette: [number, number, number][]): [number, number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  const idx = clamped * (palette.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(palette.length - 1, lo + 1);
  const f = idx - lo;
  const r = Math.round(palette[lo][0] + (palette[hi][0] - palette[lo][0]) * f);
  const g = Math.round(palette[lo][1] + (palette[hi][1] - palette[lo][1]) * f);
  const b = Math.round(palette[lo][2] + (palette[hi][2] - palette[lo][2]) * f);
  return [r, g, b, 195];
}

export const SakaiMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);

  const [wardsGeo, setWardsGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [districtsGeo, setDistrictsGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [isLowMemory, setIsLowMemory] = useState(false);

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
    advanceStep,
  } = useSimulationStore();

  const isEnd = sim.stepIdx >= TIMELINE.length - 1;
  const nextDt = isEnd ? 0 : TIMELINE[sim.stepIdx + 1] - sim.year;

  // Detect low-memory mobile devices and auto-disable heavy 3D
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowMem = (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || window.innerWidth < 640;
    setIsLowMemory(lowMem);
    if (lowMem) {
      setUse3DBuildings(false);
    }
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

  // Initialize MapLibre + deck.gl overlay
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
            id: 'base-pale',
            type: 'raster',
            source: 'gsi_pale',
            layout: { visibility: 'visible' },
          },
          {
            id: 'base-photo',
            type: 'raster',
            source: 'gsi_photo',
            layout: { visibility: 'none' },
          },
        ],
      },
      center: [135.485, 34.535],
      zoom: window.innerWidth < 640 ? 10.6 : 11.4,
      pitch: window.innerWidth < 640 ? 0 : 38,
      bearing: -10,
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

  // Toggle Aerial vs Pale basemap & 3D pitch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    try {
      map.setLayoutProperty('base-pale', 'visibility', useAerial ? 'none' : 'visible');
      map.setLayoutProperty('base-photo', 'visibility', useAerial ? 'visible' : 'none');
    } catch {
      // style not ready yet
    }
  }, [useAerial]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: use3DBuildings ? 42 : 0, duration: 450 });
  }, [use3DBuildings]);

  // Center map on selected ward with mobile upper-half offset
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedWardId) return;
    const w = sim.wards.find((x) => x.id === selectedWardId);
    if (!w) return;
    const isMobile = window.innerWidth < 640;
    const offsetY = isMobile ? -Math.round(window.innerHeight * 0.18) : 0;
    map.easeTo({
      center: [w.lng, w.lat],
      zoom: mapGranularity === 'districts' ? 12.6 : 12.1,
      offset: [0, offsetY],
      duration: 500,
    });
  }, [selectedWardId, mapGranularity, sim.wards]);

  // Build deck.gl layers
  const deckLayers = useMemo(() => {
    const layers = [];
    const wardMap = new Map(sim.wards.map((w) => [w.id, w]));

    const colorPalette: [number, number, number][] =
      mapLayer === 'econ'
        ? [
            [219, 234, 254],
            [59, 130, 246],
            [29, 78, 216],
          ]
        : mapLayer === 'pop'
        ? [
            [254, 226, 226],
            [254, 243, 199],
            [15, 118, 110],
          ]
        : mapLayer === 'health'
        ? [
            [254, 240, 138],
            [45, 212, 191],
            [15, 118, 110],
          ]
        : [
            [254, 215, 170],
            [148, 163, 184],
            [51, 65, 85],
          ];

    if (mapGranularity === 'wards' && wardsGeo) {
      layers.push(
        new GeoJsonLayer({
          id: 'sakai-wards-layer',
          data: wardsGeo,
          pickable: true,
          stroked: true,
          filled: true,
          extruded: use3DBuildings,
          wireframe: true,
          lineWidthMinPixels: 2,
          getLineColor: (f: GeoJSON.Feature) => {
            const id = f.properties?.id as WardId;
            return id === selectedWardId ? [17, 24, 39, 255] : [255, 255, 255, 220];
          },
          getLineWidth: (f: GeoJSON.Feature) => {
            const id = f.properties?.id as WardId;
            return id === selectedWardId ? 4 : 1.5;
          },
          getFillColor: (f: GeoJSON.Feature) => {
            const id = f.properties?.id as WardId;
            const w = wardMap.get(id);
            if (!w) return [203, 213, 225, 180];
            let norm = 0.5;
            if (mapLayer === 'econ') norm = (w.priv - 12) / 70;
            else if (mapLayer === 'pop') norm = ((w.pop - w.initPop) / w.initPop + 0.15) / 0.25;
            else if (mapLayer === 'health') norm = (w.hle - 72.5) / 4.5;
            else if (mapLayer === 'infra') norm = (w.durability - 55) / 35;
            return interpolateColor(norm, colorPalette);
          },
          getElevation: (f: GeoJSON.Feature) => {
            if (!use3DBuildings) return 0;
            const id = f.properties?.id as WardId;
            const w = wardMap.get(id);
            if (!w) return 100;
            if (mapLayer === 'econ') return w.priv * 24;
            if (mapLayer === 'pop') return (w.pop / 1000) * 10;
            if (mapLayer === 'health') return (w.hle - 70) * 260;
            return w.durability * 18;
          },
          updateTriggers: {
            getFillColor: [sim.wards, mapLayer],
            getElevation: [sim.wards, mapLayer, use3DBuildings],
            getLineColor: [selectedWardId],
            getLineWidth: [selectedWardId],
          },
          onClick: (info: { object?: GeoJSON.Feature }) => {
            const id = info.object?.properties?.id as WardId | undefined;
            if (id) selectWard(id);
          },
        })
      );
    }

    if (mapGranularity === 'districts' && districtsGeo) {
      layers.push(
        new GeoJsonLayer({
          id: 'sakai-districts-layer',
          data: districtsGeo,
          pickable: true,
          stroked: true,
          filled: true,
          extruded: use3DBuildings,
          lineWidthMinPixels: 1,
          getLineColor: (f: GeoJSON.Feature) =>
            f.properties?.id === selectedDistrict?.id ? [17, 24, 39, 255] : [255, 255, 255, 190],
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
            return Math.min(1800, (p.pop ?? 3000) * 0.08);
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

    return layers;
  }, [
    wardsGeo,
    districtsGeo,
    mapGranularity,
    mapLayer,
    use3DBuildings,
    sim.wards,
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
    <div className="relative w-full h-full bg-slate-100 overflow-hidden">
      <div ref={containerRef} className="w-full h-full" aria-label="堺市 3D・校区別政策地図" />

      {/* Map Controls Top-Left */}
      <div className="absolute top-16 sm:top-3 left-3 z-10 flex flex-col gap-2 max-w-[calc(100vw-24px)] sm:max-w-xs">
        {/* Granularity & 3D/Aerial Toggles */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-xl shadow-md border border-slate-200">
          <button
            type="button"
            onClick={() => setMapGranularity('wards')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mapGranularity === 'wards'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            7区
          </button>
          <button
            type="button"
            onClick={() => setMapGranularity('districts')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mapGranularity === 'districts'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <School className="w-3.5 h-3.5" />
            92小学校区
          </button>
          <div className="h-4 w-px bg-slate-200 mx-0.5" />
          <button
            type="button"
            onClick={() => setUse3DBuildings(!use3DBuildings)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              use3DBuildings ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title={isLowMemory ? 'モバイル省メモリモード中（2.5D切替可）' : '2.5D/3D立体表示切替'}
          >
            <Box className="w-3.5 h-3.5" />
            3D
          </button>
          <button
            type="button"
            onClick={() => setUseAerial(!useAerial)}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              useAerial ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            航空写真
          </button>
        </div>

        {/* Layer Selector */}
        <div className="flex flex-wrap gap-1 bg-white/95 backdrop-blur-md p-1.5 rounded-xl shadow-md border border-slate-200">
          {(Object.keys(LAYER_LABELS) as MapLayer[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setMapLayer(l)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                mapLayer === l
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {l === 'econ' ? '民間投資' : l === 'pop' ? '人口動態' : l === 'health' ? '健康長寿' : '防災耐久'}
            </button>
          ))}
        </div>

        {/* Accessible Legend */}
        <div className="hidden sm:block bg-white/90 backdrop-blur-md px-3 py-2 rounded-xl shadow border border-slate-200 text-[11px]">
          <div className="font-bold text-slate-800 mb-1">{layerMeta.title}</div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">{layerMeta.legendLow}</span>
            <div
              className="h-2 flex-1 rounded-full"
              style={{
                background:
                  mapLayer === 'econ'
                    ? 'linear-gradient(90deg, #DBEAFE, #3B82F6, #1D4ED8)'
                    : mapLayer === 'pop'
                    ? 'linear-gradient(90deg, #FEE2E2, #FEF3C7, #0F766E)'
                    : mapLayer === 'health'
                    ? 'linear-gradient(90deg, #FEF08A, #2DD4BF, #0F766E)'
                    : 'linear-gradient(90deg, #FED7AA, #94A3B8, #334155)',
              }}
            />
            <span className="text-slate-500">{layerMeta.legendHigh}</span>
          </div>
        </div>
      </div>

      {/* Selected Ward / District Floating Card */}
      {(selectedDistrict || activeWard) && (
        <div className="hidden sm:block absolute bottom-4 left-3 z-10 w-80 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-200 p-3.5">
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
              <div className="mt-2.5 flex items-center gap-2">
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
                  Street View（区役所周辺）
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setMapGranularity('districts')}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  校区を表示 →
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Mobile Primary CTA: 次期へ進む */}
      <button
        type="button"
        onClick={advanceStep}
        disabled={isEnd}
        className="sm:hidden fixed right-3 bottom-24 z-20 inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-3 text-xs font-bold text-white shadow-xl hover:bg-teal-800 disabled:opacity-50 min-h-[44px]"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        {isEnd ? '2050年到達' : `次期へ (+${nextDt}年)`}
      </button>
    </div>
  );
};
