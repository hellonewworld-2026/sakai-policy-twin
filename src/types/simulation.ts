// src/types/simulation.ts — Sakai Policy Twin Core Schema (MIT License)
export type WardId = 'sakai' | 'kita' | 'nishi' | 'minami' | 'naka' | 'higashi' | 'mihara';
export type AreaFocus = 'balanced' | 'sakai' | 'minami' | 'kita' | 'industry';
export type MapLayer = 'econ' | 'pop' | 'health' | 'infra';
export type MapGranularity = 'wards' | 'districts';
export type MayorRank = 'S' | 'A' | 'B' | 'C' | 'D';

export interface BudgetAllocation {
  child: number;    // 子育て・教育・若年居住 (20〜240億円)
  health: number;   // 健康長寿・フレイル予防 (20〜240億円)
  econ: number;     // 都心・産業・規制緩和 (20〜240億円)
  culture: number;  // 世界遺産・環濠・水辺 (10〜200億円)
  infra: number;    // 防災・老朽インフラ更新 (20〜220億円)
}

export interface WardGroundStats {
  schoolCount: number;
  agingRate: number;        // 65歳以上比率 (%) — 校区別マップ統計集計
  childRate: number;        // 0〜14歳比率 (%) — 校区別マップ統計集計
  childcareCount: number;   // 保育・認定こども園等数
  kaigoCount: number;       // 介護事業所数
  medTotal: number;         // 医療機関数
  shelterCount: number;     // 指定避難所等数
  parkCount: number;        // 公園数
  bunkazaiCount: number;    // 文化財件数
  commuteRailRatio: number; // 鉄道通勤比率 (%)
  empManufacturing: number; // 製造業就業者数
}

export interface WardState {
  id: WardId;
  name: string;
  lat: number;        // 区役所実測緯度 (WGS84 / Street View外部リンク用)
  lng: number;        // 区役所実測経度
  pop: number;        // 当期推計人口 (人)
  initPop: number;    // 2026年基準人口 (人)
  priv: number;       // 区内への民間投資波及額 (億円/年)
  hle: number;        // 区内健康寿命目安 (歳)
  tfr: number;        // 区内出生率目安
  durability: number; // インフラ耐久指数 (0〜100)
  ground: WardGroundStats;
}

export interface LagEffect {
  id: string;
  targetYear: number;
  label: string;
  metric: 'tfr' | 'hle' | 'priv' | 'val';
  delta: number;
}

export interface HistoryPoint {
  stepIdx: number;
  year: number;
  pop: number;
  tfr: number;
  hle: number;
  priv: number;
  val: number;
  reserve: number;
  taxRev: number;
  socialCost: number;
  durability: number;
  approval: number;
}

export interface PolicyEvent {
  id: string;
  year: number;
  title: string;
  description: string;
  category: 'economic' | 'demographic' | 'disaster' | 'health';
  choices: {
    id: string;
    label: string;
    effectSummary: string;
    apply: (state: SimulationState) => Partial<SimulationState>;
  }[];
}

export interface Mission {
  id: string;
  title: string;
  desc: string;
  rewardReserve: number;
  check: (state: SimulationState) => boolean;
}

export interface SimulationState {
  stepIdx: number;              // 0..14 (TIMELINE: 2026..2035[1yr], 2038..2050[3yr])
  year: number;
  pop: number;                  // 全市推計人口 (初期 798,089)
  tfr: number;                  // 合計特殊出生率 (初期 1.24)
  hle: number;                  // 健康寿命・男女平均 (初期 73.64)
  priv: number;                 // 年間民間投資誘発額 (億円)
  val: number;                  // 1人当たり付加価値額 (初期 467万円 → 目標 577万円)
  reserve: number;              // 財政余力・基金 (億円)
  taxRev: number;               // 市税収入 (初期 1,675億円)
  socialCost: number;           // 社会保障・介護費圧力 (初期 971億円)
  durability: number;           // 防災・インフラ耐久指数 (0〜100)
  approval: number;             // 市民支持率 (0〜100%)
  rank: MayorRank;              // 市長評価ランク (S/A/B/C/D)
  ticker: string[];             // SimCity風 市政ニュースティッカー
  completedMissions: string[];  // 達成済みミッションID
  alloc: BudgetAllocation;
  focus: AreaFocus;
  specials: Record<string, boolean>;
  lagEffects: LagEffect[];
  wards: WardState[];
  history: HistoryPoint[];
  baselineHistory: HistoryPoint[];
  eventLog: { year: number; title: string; choiceLabel: string }[];
}
