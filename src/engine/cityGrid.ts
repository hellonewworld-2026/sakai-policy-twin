// src/engine/cityGrid.ts — True-Geography 42x42 Sakai City Isometric Grid (100% Sakai-only)
import realMapData from '../data/sakaiRealMap.json';
import type { WardId } from '../types/simulation';

export const GRID_SIZE = realMapData.gridSize; // 42

export type TileType =
  | 'sea'
  | 'river'
  | 'moat'
  | 'road'
  | 'rail'
  | 'tram'
  | 'station'
  | 'public'
  | 'kofun'
  | 'park'
  | 'com_high'
  | 'com_low'
  | 'res_high'
  | 'res_low'
  | 'ind'
  | 'mobility'
  | 'vacant';

export type BuildTool =
  | 'inspect'
  | 'res_high'
  | 'res_low'
  | 'com_high'
  | 'public'
  | 'mobility'
  | 'park'
  | 'bulldoze';

export interface CityTile {
  x: number;
  y: number;
  wardId: WardId;
  wardName: string;
  districtName: string; // Real elementary school district name
  type: TileType;
  label: string;
  desc: string;
  height: number;
  val: number;
  walk: number;
  aging: number;
  protected?: boolean;
  lat: number;
  lng: number;
}

export const BUILD_TOOLS: {
  id: BuildTool;
  name: string;
  shortName: string;
  cost: number;
  desc: string;
  icon: string;
}[] = [
  { id: 'inspect', name: '区画調査', shortName: '調査', cost: 0, desc: '校区統計・現地確認', icon: '🔍' },
  { id: 'res_high', name: '都市型マンション', shortName: 'マンション', cost: 15, desc: '若年・子育て誘致（人口↑）', icon: '🏢' },
  { id: 'res_low', name: '戸建住宅街', shortName: '住宅街', cost: 10, desc: 'ゆとりある定住環境', icon: '🏠' },
  { id: 'com_high', name: '商業・オフィスビル', shortName: '商業ビル', cost: 20, desc: '民間投資・付加価値↑', icon: '🏬' },
  { id: 'public', name: '公共・医療福祉', shortName: '公共医療', cost: 18, desc: '保育・医療・防災強化', icon: '🏥' },
  { id: 'mobility', name: '交通ハブ・MaaS', shortName: '交通ハブ', cost: 22, desc: '駅連携・回遊性大幅↑', icon: '🚊' },
  { id: 'park', name: '公園・水辺緑地', shortName: '公園緑地', cost: 12, desc: '健康寿命・魅力向上', icon: '🌳' },
  { id: 'bulldoze', name: '低未利用地整理', shortName: '整地', cost: 4, desc: '更地化（保全区不可）', icon: '🚜' },
];

export const REAL_RAIL_CELLS = realMapData.rails as {
  x: number;
  y: number;
  kind: 'rail' | 'tram';
  line: string;
}[];

export const REAL_STATIONS = realMapData.stations as {
  x: number;
  y: number;
  name: string;
  line: string;
}[];

function latLngToGrid(lat: number, lng: number): { x: number; y: number } {
  const { minLon, maxLon, minLat, maxLat } = realMapData.bounds;
  const x = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(((lng - minLon) / (maxLon - minLon)) * GRID_SIZE)));
  const y = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(((maxLat - lat) / (maxLat - minLat)) * GRID_SIZE)));
  return { x, y };
}

function seeded(x: number, y: number): number {
  const v = Math.sin((x + 1) * 127.1 + (y + 1) * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function createInitialSakaiGrid(): (CityTile | null)[][] {
  // Initialize 42x42 grid with null (outside Sakai City is NOT rendered)
  const grid: (CityTile | null)[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => null)
  );

  // Build quick lookup maps for real railways & stations
  const stationMap = new Map<string, { name: string; line: string }>();
  for (const st of REAL_STATIONS) {
    stationMap.set(`${st.x},${st.y}`, { name: st.name, line: st.line });
  }
  const railMap = new Map<string, { kind: 'rail' | 'tram'; line: string }>();
  for (const rc of REAL_RAIL_CELLS) {
    railMap.set(`${rc.x},${rc.y}`, { kind: rc.kind, line: rc.line });
  }

  // Key real-world Sakai City coordinates
  const kofunPos = latLngToGrid(34.5641, 135.4875);
  const daisenPos = latLngToGrid(34.5555, 135.4805);
  const cityHallPos = latLngToGrid(34.5733, 135.4830);
  const hospitalPos = latLngToGrid(34.5446, 135.4754);
  const hamaderaPos = latLngToGrid(34.5415, 135.4395);
  const oizumiPos = latLngToGrid(34.5635, 135.5345);
  const lighthousePos = latLngToGrid(34.5835, 135.4592);

  const wardOfficeCoords: { x: number; y: number; name: string }[] = [
    { ...latLngToGrid(34.5579, 135.5074), name: '北区役所' },
    { ...latLngToGrid(34.5349, 135.4488), name: '西区役所' },
    { ...latLngToGrid(34.4876, 135.4959), name: '南区役所' },
    { ...latLngToGrid(34.5303, 135.5021), name: '中区役所' },
    { ...latLngToGrid(34.5276, 135.5343), name: '東区役所' },
    { ...latLngToGrid(34.5396, 135.5635), name: '美原区役所' },
  ];

  // Populate only cells inside Sakai City's true boundary
  for (const c of realMapData.cells) {
    const r = seeded(c.x, c.y);
    const wardId = c.w as WardId;

    let type: TileType = 'res_low';
    let label = `${c.e}区 住宅街`;
    let desc = `${c.wn}（${c.e}）の住宅エリア。`;
    let height = 0.55 + r * 0.3;
    let val = Math.min(85, Math.max(38, Math.round(45 + c.dn / 450)));
    let walk = 52;
    const aging = c.ag;
    let isProtected = false;

    const st = stationMap.get(`${c.x},${c.y}`);
    const rl = railMap.get(`${c.x},${c.y}`);
    const distKofun = Math.hypot(c.x - kofunPos.x, c.y - kofunPos.y);
    const distDaisen = Math.hypot(c.x - daisenPos.x, c.y - daisenPos.y);
    const distHamadera = Math.hypot(c.x - hamaderaPos.x, c.y - hamaderaPos.y);
    const distOizumi = Math.hypot(c.x - oizumiPos.x, c.y - oizumiPos.y);

    // 1. Real Stations
    if (st) {
      type = 'station';
      label = `${st.name}駅（${st.line}）`;
      desc = `堺市内の実在鉄道駅。${c.e}周辺の交通・商業結節点。`;
      height = 1.4;
      val = 84;
      walk = 92;
      isProtected = true;
    }
    // 2. Real Railway & Hankai Tramway Lines
    else if (rl) {
      type = rl.kind;
      label = rl.line;
      desc = rl.kind === 'tram' ? '阪堺電気軌道（路面電車）の実在軌道。' : `${rl.line}の実在鉄道路線。`;
      height = 0.15;
      val = 60;
      walk = 82;
      isProtected = true;
    }
    // 3. Mozu Kofun (World Heritage)
    else if (distKofun <= 1.5) {
      type = 'kofun';
      label = '仁徳天皇陵古墳（百舌鳥古墳群）';
      desc = '世界文化遺産。厳重な景観・環境保全区域のため改変不可。';
      height = 1.9;
      val = 94;
      walk = 88;
      isProtected = true;
    }
    // 4. City Hall & Ward Offices & Municipal Hospital
    else if (c.x === cityHallPos.x && c.y === cityHallPos.y) {
      type = 'public';
      label = '堺市役所 高層館（堺東）';
      desc = '堺市政の中枢。21階建て高層館展望ロビーを備えるシンボル施設。';
      height = 3.4;
      val = 90;
      walk = 90;
    } else if (c.x === hospitalPos.x && c.y === hospitalPos.y) {
      type = 'public';
      label = '堺市立総合医療センター';
      desc = '三次救急・災害拠点病院を担う堺市の基幹医療施設。';
      height = 2.3;
      val = 84;
      walk = 82;
    } else if (c.x === lighthousePos.x && c.y === lighthousePos.y) {
      type = 'public';
      label = '旧堺燈台（堺旧港）';
      desc = '国指定史跡。臨海親水エリアの象徴的ランドマーク。';
      height = 1.7;
      val = 82;
      walk = 84;
      isProtected = true;
    } else if (wardOfficeCoords.some((wo) => wo.x === c.x && wo.y === c.y)) {
      const wo = wardOfficeCoords.find((wo) => wo.x === c.x && wo.y === c.y)!;
      type = 'public';
      label = wo.name;
      desc = `${c.wn}の行政・防災・市民窓口の中核拠点。`;
      height = 2.0;
      val = 80;
      walk = 82;
    }
    // 5. Major Parks (Daisen, Hamadera, Oizumi)
    else if (distDaisen <= 1.3 || distHamadera <= 1.4 || distOizumi <= 1.4) {
      type = 'park';
      label = distDaisen <= 1.3 ? '大仙公園' : distHamadera <= 1.4 ? '浜寺公園' : '大泉緑地';
      desc = '堺市を代表する大規模都市公園・広域防災緑地。';
      height = 0.5;
      val = 76;
      walk = 84;
    }
    // 6. Coastal Industrial Zone (堺泉北臨海工業地帯: lng < 135.442)
    else if (c.lng < 135.442 || (c.lng < 135.454 && c.lat > 34.568)) {
      if (c.lng < 135.415) {
        type = 'sea';
        label = '堺泉北港 臨海埠頭・水面';
        desc = '大阪湾に面した国際物流・港湾エリア。';
        height = 0;
        val = 45;
        walk = 30;
        isProtected = true;
      } else {
        type = 'ind';
        label = `${c.wn} 臨海工業・GXゾーン`;
        desc = '堺泉北臨海工業地帯。製造業・エネルギー・物流施設が集積。';
        height = 1.4 + r * 0.8;
        val = 75;
        walk = 42;
      }
    }
    // 7. Arterial Roads (Central Ring, Route 26, Route 310, Oshoji)
    else if (
      c.y === cityHallPos.y ||
      c.y === 15 ||
      c.x === 16 ||
      (c.x === 24 && c.y >= 10 && c.y <= 28)
    ) {
      type = 'road';
      label = c.y === cityHallPos.y ? '大小路・フェニックス通り' : c.y === 15 ? '大阪中央環状線' : '主要幹線道路';
      desc = `${c.wn}を結ぶ広域幹線道路網。`;
      height = 0.08;
      val = 60;
      walk = 74;
    }
    // 8. Commercial / High-Rise near stations
    else if (
      REAL_STATIONS.some((s) => Math.hypot(s.x - c.x, s.y - c.y) <= 1.6) &&
      r < 0.58
    ) {
      type = r < 0.34 ? 'com_high' : 'res_high';
      label = type === 'com_high' ? `${c.e} 駅前商業・オフィス` : `${c.e} 駅前マンション`;
      desc = `駅徒歩圏の都市機能集積エリア（人口密度 ${c.dn.toLocaleString()}人/km²）。`;
      height = type === 'com_high' ? 2.1 + r * 1.1 : 1.7 + r * 0.9;
      val = Math.min(92, val + 18);
      walk = 84;
    }
    // 9. Senboku New Town High-Rise & Dense Urban Districts
    else if (c.dn >= 9500 || (wardId === 'minami' && r < 0.38)) {
      type = r < 0.5 ? 'res_high' : 'res_low';
      label = wardId === 'minami' ? `${c.e} ニュータウン団地` : `${c.e} 集合住宅街`;
      desc = `${c.e}の住宅エリア（高齢化率 ${c.ag}% / 年少率 ${c.ch}%）。`;
      height = type === 'res_high' ? 1.6 + r * 0.7 : 0.65 + r * 0.3;
      walk = 64;
    }
    // 10. Local Schools / Parks / Vacant
    else if (r > 0.9) {
      type = 'vacant';
      label = `${c.e} 低未利用地`;
      desc = '住宅・商業・公園などへ再編可能な遊休地。';
      height = 0.15;
      val = 34;
    } else if (r > 0.82) {
      type = 'park';
      label = `${c.e} 街区公園`;
      desc = '地域の憩いと子どもの遊び場。';
      height = 0.4;
      val = 62;
      walk = 70;
    } else if (r < 0.08) {
      type = 'public';
      label = `${c.e}（学校・避難所）`;
      desc = '92小学校区ネットワークの教育・地域防災拠点。';
      height = 1.1;
      val = 68;
      walk = 72;
    }

    grid[c.y][c.x] = {
      x: c.x,
      y: c.y,
      wardId,
      wardName: c.wn,
      districtName: c.e,
      type,
      label,
      desc,
      height,
      val,
      walk,
      aging,
      protected: isProtected,
      lat: c.lat,
      lng: c.lng,
    };
  }

  return grid;
}
