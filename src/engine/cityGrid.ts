// src/engine/cityGrid.ts — 28x28 Sakai City Isometric Grid (100% Sakai-only, grounded in 7-ward geography)
import type { WardId } from '../types/simulation';

export const GRID_SIZE = 28;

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
  type: TileType;
  label: string;
  desc: string;
  height: number; // relative height (0..3.6)
  val: number;    // 付加価値指数 (0..100)
  walk: number;   // 交通・回遊性 (0..100)
  aging: number;  // 高齢化・空き家リスク (0..100)
  protected?: boolean;
  upgraded?: boolean;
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
  { id: 'inspect', name: '区画調査', shortName: '調査', cost: 0, desc: '施設詳細・校区統計・現地確認', icon: '🔍' },
  { id: 'res_high', name: '都市型マンション', shortName: 'マンション', cost: 15, desc: '若年・子育て世帯誘致（人口↑）', icon: '🏢' },
  { id: 'res_low', name: '戸建住宅街', shortName: '住宅街', cost: 10, desc: 'ゆとりある定住環境整備', icon: '🏠' },
  { id: 'com_high', name: '商業・オフィスビル', shortName: '商業ビル', cost: 20, desc: '民間投資・付加価値額↑', icon: '🏬' },
  { id: 'public', name: '公共・医療福祉施設', shortName: '公共医療', cost: 18, desc: '保育・医療・防災拠点強化', icon: '🏥' },
  { id: 'mobility', name: '交通ハブ・MaaS', shortName: '交通ハブ', cost: 22, desc: '駅連携・周辺回遊性大幅↑', icon: '🚊' },
  { id: 'park', name: '公園・水辺緑地', shortName: '公園緑地', cost: 12, desc: '健康寿命・魅力向上', icon: '🌳' },
  { id: 'bulldoze', name: '低未利用地整理', shortName: '整地', cost: 4, desc: '老朽建物解体（保全区不可）', icon: '🚜' },
];

const WARD_NAMES: Record<WardId, string> = {
  sakai: '堺区',
  kita: '北区',
  nishi: '西区',
  minami: '南区',
  naka: '中区',
  higashi: '東区',
  mihara: '美原区',
};

// Map (x, y) on 28x28 grid to Sakai's 7 wards geographically:
// West (small x) = Osaka Bay -> Sakai/Nishi
// North (small y) = Yamato River -> Sakai/Kita
// Center-East = Naka / Higashi / Mihara
// South (large y) = Minami (Senboku New Town)
export function getWardForCoord(x: number, y: number): WardId {
  if (y >= 19) return 'minami';
  if (x >= 21 && y >= 10 && y <= 18) return 'mihara';
  if (x >= 16 && y >= 12 && y <= 18) return 'higashi';
  if (x >= 11 && x <= 15 && y >= 12 && y <= 18) return 'naka';
  if (x <= 10 && y >= 12 && y <= 18) return 'nishi';
  if (x >= 13 && y <= 11) return 'kita';
  return 'sakai';
}

function seeded(x: number, y: number, salt = 0): number {
  const v = Math.sin((x + 1) * 127.1 + (y + 1) * 311.7 + salt * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export function createInitialSakaiGrid(): CityTile[][] {
  const grid: CityTile[][] = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    const row: CityTile[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      const wardId = getWardForCoord(x, y);
      const wardName = WARD_NAMES[wardId];
      // Approximate WGS84 lat/lng across Sakai City for Street View external links
      const lat = Number((34.602 - y * 0.0046).toFixed(6));
      const lng = Number((135.425 + x * 0.0052).toFixed(6));

      let type: TileType = 'res_low';
      let label = `${wardName} 住宅街区`;
      let desc = '堺市の落ち着いた戸建て住宅エリア。';
      let height = 0.65;
      let val = 50;
      let walk = 52;
      let aging = wardId === 'minami' ? 36 : wardId === 'kita' ? 24 : 28;
      let isProtected = false;

      const r = seeded(x, y);

      // 1. Osaka Bay (West coast) & Old Sakai Port
      if (x <= 2 || (x === 3 && y >= 3 && y <= 16)) {
        type = 'sea';
        label = '大阪湾（堺泉北港）';
        desc = '堺の臨海部・大阪湾沿岸。海運・臨海産業の玄関口。';
        height = 0;
        val = 30;
        walk = 20;
        isProtected = true;
      }
      // 2. Yamato River (North border)
      else if (y === 0 && x >= 3) {
        type = 'river';
        label = '大和川';
        desc = '堺市北端を流れる一級河川。親水・防災の重要軸。';
        height = 0;
        val = 40;
        walk = 55;
        isProtected = true;
      }
      // 3. Ishizu River (Sakai / Nishi border)
      else if (y === 12 && x >= 3 && x <= 11) {
        type = 'river';
        label = '石津川';
        desc = '西区と堺区を結び大阪湾へ注ぐ河川。';
        height = 0;
        val = 42;
        walk = 52;
        isProtected = true;
      }
      // 4. Coastal Industrial Zone (Sakai/Nishi bayfront)
      else if ((x === 3 || x === 4) && y >= 4 && y <= 17) {
        type = 'ind';
        label = y <= 10 ? '堺臨海工業・物流ゾーン' : '堺泉北臨海コンビナート';
        desc = '堺の製造業・エネルギー・GXを支える臨海産業拠点。';
        height = 1.4 + r * 0.7;
        val = 74;
        walk = 38;
      }
      // 5. Railways & Roads
      // Nankai Main Line (N-S near coast x=5)
      else if (x === 5 && y >= 1 && y <= 20) {
        if (y === 5 || y === 13 || y === 16) {
          type = 'station';
          label = y === 5 ? '南海本線 堺駅' : y === 13 ? '南海 石津川駅' : '南海 浜寺公園駅';
          desc = '南海本線の主要駅。都心・臨海部への鉄道アクセス拠点。';
          height = 1.3;
          val = 82;
          walk = 90;
          isProtected = true;
        } else {
          type = 'rail';
          label = '南海本線';
          desc = '堺駅〜浜寺公園駅を結ぶ主要鉄道路線。';
          height = 0.2;
          val = 60;
          walk = 78;
          isProtected = true;
        }
      }
      // Hankai Tramway (路面電車 x=7)
      else if (x === 7 && y >= 1 && y <= 16) {
        type = 'tram';
        label = '阪堺電気軌道（路面電車）';
        desc = '堺のまちを南北に結ぶ歴史ある路面電車。回遊性の要。';
        height = 0.15;
        val = 62;
        walk = 86;
        isProtected = true;
      }
      // Nankai Koya Line & Semboku Line (x=11 -> diagonal to Minami)
      else if ((x === 11 && y >= 1 && y <= 13) || (x === 13 && y >= 14 && y <= 25)) {
        if (y === 6 || y === 10 || y === 21 || y === 24) {
          type = 'station';
          label =
            y === 6
              ? '南海高野線 堺東駅'
              : y === 10
              ? '中百舌鳥駅（南海・御堂筋線）'
              : y === 21
              ? '泉北高速 泉ケ丘駅'
              : '泉北高速 栂・美木多駅';
          desc = '主要ターミナル駅。周辺に商業・マンションが集積。';
          height = 1.5;
          val = 88;
          walk = 94;
          isProtected = true;
        } else {
          type = 'rail';
          label = y <= 13 ? '南海高野線' : '泉北高速鉄道線';
          desc = '堺東・中百舌鳥・泉北ニュータウンを結ぶ幹線鉄道。';
          height = 0.2;
          val = 64;
          walk = 82;
          isProtected = true;
        }
      }
      // Main Arterial Roads (大小路 y=6, 中央環状線 y=11, 泉北1号線 y=21, x=15)
      else if (y === 6 || y === 11 || y === 21 || (x === 15 && y >= 2 && y <= 25)) {
        type = 'road';
        label = y === 6 ? '大小路・フェニックス通り' : y === 11 ? '大阪中央環状線' : '幹線道路（府道）';
        desc = '市内の東西・南北を結ぶ主要幹線道路。自動運転バス導入候補軸。';
        height = 0.08;
        val = 58;
        walk = 72;
      }
      // 6. Mozu Kofun & Daisen Park (World Heritage Protected)
      else if (x >= 12 && x <= 14 && y >= 7 && y <= 9) {
        type = 'kofun';
        label = '仁徳天皇陵古墳（百舌鳥古墳群）';
        desc = '世界文化遺産。厳重な景観・環境保全区域であり改変不可。';
        height = 1.8;
        val = 92;
        walk = 88;
        isProtected = true;
      }
      // Moat around Kofun & Old Sakai Kangou
      else if (
        ((x === 11 || x === 15) && y >= 7 && y <= 9) ||
        (x === 6 && y >= 3 && y <= 8)
      ) {
        type = 'moat';
        label = x === 6 ? '堺環濠（内川・土居川）' : '古墳周濠';
        desc = '中世自治都市・堺の歴史を伝える水辺空間。';
        height = 0;
        val = 74;
        walk = 80;
        isProtected = true;
      }
      // 7. Major Parks (Daisen Park, Hamadera Park, Oizumi Ryokuchi)
      else if (
        (x >= 12 && x <= 14 && y === 10) ||
        (x === 4 && y >= 15 && y <= 17) ||
        (x >= 18 && x <= 20 && y >= 7 && y <= 9)
      ) {
        type = 'park';
        label =
          y === 10
            ? '大仙公園'
            : x === 4
            ? '浜寺公園'
            : '大泉緑地';
        desc = '市民の健康・憩いを支える広域都市公園。';
        height = 0.5;
        val = 76;
        walk = 84;
      }
      // 8. Public Facilities (City Hall, Ward Offices, Medical Centers, Schools)
      else if (
        (x === 10 && y === 6) ||
        (x === 16 && y === 7) ||
        (x === 8 && y === 15) ||
        (x === 12 && y === 22) ||
        (x === 14 && y === 15) ||
        (x === 18 && y === 15) ||
        (x === 23 && y === 14) ||
        (x === 9 && y === 8)
      ) {
        type = 'public';
        label =
          x === 10 && y === 6
            ? '堺市役所 高層館（堺東）'
            : x === 9 && y === 8
            ? '市立総合医療センター・防災拠点'
            : `${wardName}役所・公共複合施設`;
        desc = '行政サービス・地域医療・防災避難の中核となる公共施設。';
        height = x === 10 && y === 6 ? 3.2 : 1.9;
        val = 86;
        walk = 85;
      }
      // 9. Urban Commercial Core (Sakai-Higashi / Sakai Sta / Nakamozu)
      else if (
        (x >= 8 && x <= 10 && y >= 4 && y <= 7) ||
        (x >= 13 && x <= 14 && y >= 11 && y <= 12) ||
        (x >= 12 && x <= 14 && y === 22)
      ) {
        type = r < 0.65 ? 'com_high' : 'com_low';
        label = type === 'com_high' ? `${wardName} 商業・オフィスビル` : `${wardName} 商店街・店舗`;
        desc = '民間商業・オフィスが集積し、市税と付加価値を生み出すエリア。';
        height = type === 'com_high' ? 2.2 + r * 1.1 : 1.1 + r * 0.4;
        val = 80;
        walk = 82;
      }
      // 10. High-rise Residential / New Town Apartments (Kita & Senboku)
      else if (
        (wardId === 'kita' && r < 0.48) ||
        (wardId === 'minami' && x >= 11 && x <= 18 && y >= 20 && y <= 25 && r < 0.52)
      ) {
        type = 'res_high';
        label = wardId === 'minami' ? '泉北ニュータウン集合住宅' : `${wardName} 高層マンション`;
        desc = wardId === 'minami' ? '多世代共生と再生が進む大規模集合住宅エリア。' : '駅近の都市型マンション群。';
        height = 1.7 + r * 0.9;
        val = 64;
        walk = 68;
      }
      // 11. Occasional vacant/underutilized lots or local parks
      else if (r > 0.88) {
        type = 'vacant';
        label = `${wardName} 低未利用地・駐車場`;
        desc = '再開発・住宅・商業誘致が可能な整備予定地。';
        height = 0.15;
        val = 34;
        walk = 45;
        aging += 10;
      } else if (r > 0.78) {
        type = 'park';
        label = `${wardName} 街区公園・緑地`;
        desc = '身近な公園・子どもの遊び場。';
        height = 0.4;
        val = 60;
        walk = 70;
      } else if (r < 0.12) {
        type = 'public';
        label = `${wardName} 小中学校・地域施設`;
        desc = '92小学校区ネットワークを構成する地域教育・防災拠点。';
        height = 1.15;
        val = 68;
        walk = 72;
      } else {
        type = 'res_low';
        label = `${wardName} 戸建住宅街`;
        desc = '堺市の生活基盤を支える低層住宅エリア。';
        height = 0.6 + r * 0.35;
        val = 54;
        walk = 56;
      }

      row.push({
        x,
        y,
        wardId,
        wardName,
        type,
        label,
        desc,
        height,
        val,
        walk,
        aging,
        protected: isProtected,
        lat,
        lng,
      });
    }
    grid.push(row);
  }

  return grid;
}
