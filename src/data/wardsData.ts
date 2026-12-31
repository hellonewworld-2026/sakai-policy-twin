import type { AreaFocus, BudgetAllocation, Mission, PolicyEvent, WardId, WardState } from '../types/simulation';

export const MISSIONS: Mission[] = [
  {
    id: 'm_tfr_135',
    title: '子育て安心都市',
    desc: '合計特殊出生率 1.35 以上を達成',
    rewardReserve: 20,
    check: (s) => s.tfr >= 1.35,
  },
  {
    id: 'm_hle_75',
    title: '健康長寿トップランナー',
    desc: '平均健康寿命 75.0歳 以上を達成',
    rewardReserve: 20,
    check: (s) => s.hle >= 75.0,
  },
  {
    id: 'm_val_577',
    title: '基本計画2030 付加価値目標',
    desc: '1人当たり付加価値額 577万円 以上を達成',
    rewardReserve: 25,
    check: (s) => s.val >= 577,
  },
  {
    id: 'm_infra_82',
    title: '強靭レジリエンス都市',
    desc: '防災・インフラ耐久指数 82pt 以上を達成',
    rewardReserve: 15,
    check: (s) => s.durability >= 82,
  },
  {
    id: 'm_pop_760k',
    title: '人口減少への防波堤',
    desc: '2040年以降も総人口 75万人 以上を維持',
    rewardReserve: 30,
    check: (s) => s.year >= 2041 && s.pop >= 750000,
  },
];

export const TIMELINE: readonly number[] = [
  2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2038, 2041, 2044, 2047, 2050,
];

export const INITIAL_ALLOC: BudgetAllocation = {
  child: 105,
  health: 85,
  econ: 80,
  culture: 35,
  infra: 95,
};

export const BUDGET_LIMITS: Record<keyof BudgetAllocation, { min: number; max: number; label: string; shortLabel: string; color: string; lagText: string }> = {
  child: {
    min: 20,
    max: 240,
    label: '子育て・教育・若年居住',
    shortLabel: '子育て',
    color: '#0F766E',
    lagText: 'T+2〜15年（出生率→将来人口構造）',
  },
  health: {
    min: 20,
    max: 240,
    label: '健康長寿・フレイル予防',
    shortLabel: '健康予防',
    color: '#115E59',
    lagText: 'T+3〜12年（健康寿命→介護費抑制）',
  },
  econ: {
    min: 20,
    max: 240,
    label: '都心・産業・規制緩和',
    shortLabel: '都心産業',
    color: '#1D4ED8',
    lagText: 'T+1〜6年（民間投資乗数・市税増）',
  },
  culture: {
    min: 10,
    max: 200,
    label: '世界遺産・環濠・水辺',
    shortLabel: '文化観光',
    color: '#2563EB',
    lagText: 'T+1〜4年（短期回遊・ブランド）',
  },
  infra: {
    min: 20,
    max: 220,
    label: '防災・老朽インフラ更新',
    shortLabel: '防災基盤',
    color: '#4B5563',
    lagText: 'T+0〜12年（継続耐久・災害耐性）',
  },
};

export const BUDGET_PRESETS: { id: string; name: string; desc: string; alloc: BudgetAllocation; focus: AreaFocus }[] = [
  {
    id: 'balanced',
    name: 'バランス型',
    desc: '現行基準に近い均衡配分',
    alloc: { child: 105, health: 85, econ: 80, culture: 35, infra: 95 },
    focus: 'balanced',
  },
  {
    id: 'childcare',
    name: '子育て・予防特化',
    desc: '出生率回復と健康寿命延伸を優先',
    alloc: { child: 155, health: 115, econ: 55, culture: 25, infra: 75 },
    focus: 'minami',
  },
  {
    id: 'growth',
    name: '成長投資型',
    desc: '都心・臨海部への民間投資誘発を最大化',
    alloc: { child: 85, health: 70, econ: 145, culture: 60, infra: 95 },
    focus: 'sakai',
  },
];

export const AREA_FOCUS_OPTIONS: { id: AreaFocus; label: string; desc: string }[] = [
  { id: 'balanced', label: '全7区均衡', desc: '全区へ均等に政策リソースを配分' },
  { id: 'sakai', label: '堺区・都心集中', desc: '堺東・堺駅周辺へ民間投資を誘発（乗数+0.12）' },
  { id: 'minami', label: '南区・泉北再生', desc: '高齢化率36.0%の南区へ子育て・健康予防を重点配分' },
  { id: 'kita', label: '北区・文教住宅', desc: '鉄道通勤圏・若年ファミリー定着を強化' },
  { id: 'industry', label: '臨海・ものづくり', desc: '西区・堺区臨海部の産業付加価値を底上げ' },
];

export const SPECIAL_POLICIES: {
  id: string;
  title: string;
  costPerYear: number;
  summary: string;
  badge: string;
}[] = [
  {
    id: 'deregulation_maas',
    title: '堺東・堺駅 容積率緩和＆自動運転MaaS',
    costPerYear: 12,
    summary: '民間投資乗数 M_lev +0.45倍・1人当たり付加価値向上',
    badge: '成長レバレッジ',
  },
  {
    id: 'senboku_renewal',
    title: '泉北ニュータウン 次世代多世代共創プロジェクト',
    costPerYear: 15,
    summary: '南区の自然減を緩和し、子育て・健康寿命の遅延効果を追加',
    badge: '南区重点',
  },
  {
    id: 'mozu_night_tourism',
    title: '百舌鳥・古市古墳群＆環濠 ナイトタイムエコノミー',
    costPerYear: 8,
    summary: '世界遺産周辺の滞在消費を拡大し、文化投資の波及効率を強化',
    badge: '観光波及',
  },
  {
    id: 'bay_carbon_neutral',
    title: '堺泉北臨海部 カーボンニュートラル・DX特区',
    costPerYear: 14,
    summary: '製造業の高付加価値化（付加価値額+3.5万円/年効果）',
    badge: '産業転換',
  },
];

// Grounded 7-ward baseline: 2026年12月推計人口（798,089人） + 校区別マップ統計集計値
export const INITIAL_WARDS: WardState[] = [
  {
    id: 'sakai',
    name: '堺区',
    lat: 34.5733,
    lng: 135.483,
    pop: 150346,
    initPop: 150346,
    priv: 62,
    hle: 73.7,
    tfr: 1.21,
    durability: 76,
    ground: {
      schoolCount: 16,
      agingRate: 26.4,
      childRate: 10.4,
      childcareCount: 51,
      kaigoCount: 785,
      medTotal: 177,
      shelterCount: 138,
      parkCount: 127,
      bunkazaiCount: 34,
      commuteRailRatio: 64.4,
      empManufacturing: 10933,
    },
  },
  {
    id: 'kita',
    name: '北区',
    lat: 34.5579,
    lng: 135.5074,
    pop: 157128,
    initPop: 157128,
    priv: 48,
    hle: 74.3,
    tfr: 1.32,
    durability: 79,
    ground: {
      schoolCount: 15,
      agingRate: 24.5,
      childRate: 11.7,
      childcareCount: 65,
      kaigoCount: 626,
      medTotal: 160,
      shelterCount: 24,
      parkCount: 133,
      bunkazaiCount: 8,
      commuteRailRatio: 69.2,
      empManufacturing: 9772,
    },
  },
  {
    id: 'nishi',
    name: '西区',
    lat: 34.5349,
    lng: 135.4488,
    pop: 131434,
    initPop: 131434,
    priv: 38,
    hle: 73.6,
    tfr: 1.26,
    durability: 75,
    ground: {
      schoolCount: 14,
      agingRate: 26.6,
      childRate: 11.6,
      childcareCount: 41,
      kaigoCount: 627,
      medTotal: 126,
      shelterCount: 64,
      parkCount: 210,
      bunkazaiCount: 15,
      commuteRailRatio: 54.7,
      empManufacturing: 9920,
    },
  },
  {
    id: 'minami',
    name: '南区',
    lat: 34.4876,
    lng: 135.4959,
    pop: 125157,
    initPop: 125157,
    priv: 22,
    hle: 73.1,
    tfr: 1.14,
    durability: 71,
    ground: {
      schoolCount: 19,
      agingRate: 36.0,
      childRate: 9.6,
      childcareCount: 34,
      kaigoCount: 430,
      medTotal: 119,
      shelterCount: 35,
      parkCount: 243,
      bunkazaiCount: 19,
      commuteRailRatio: 49.9,
      empManufacturing: 7370,
    },
  },
  {
    id: 'naka',
    name: '中区',
    lat: 34.5303,
    lng: 135.5021,
    pop: 114665,
    initPop: 114665,
    priv: 28,
    hle: 73.5,
    tfr: 1.25,
    durability: 74,
    ground: {
      schoolCount: 13,
      agingRate: 27.6,
      childRate: 11.6,
      childcareCount: 31,
      kaigoCount: 698,
      medTotal: 81,
      shelterCount: 22,
      parkCount: 256,
      bunkazaiCount: 5,
      commuteRailRatio: 42.8,
      empManufacturing: 8367,
    },
  },
  {
    id: 'higashi',
    name: '東区',
    lat: 34.5276,
    lng: 135.5343,
    pop: 83738,
    initPop: 83738,
    priv: 20,
    hle: 73.8,
    tfr: 1.27,
    durability: 77,
    ground: {
      schoolCount: 9,
      agingRate: 29.2,
      childRate: 12.2,
      childcareCount: 21,
      kaigoCount: 332,
      medTotal: 73,
      shelterCount: 16,
      parkCount: 128,
      bunkazaiCount: 3,
      commuteRailRatio: 57.5,
      empManufacturing: 7856,
    },
  },
  {
    id: 'mihara',
    name: '美原区',
    lat: 34.5396,
    lng: 135.5635,
    pop: 35621,
    initPop: 35621,
    priv: 14,
    hle: 73.4,
    tfr: 1.22,
    durability: 73,
    ground: {
      schoolCount: 6,
      agingRate: 30.8,
      childRate: 11.3,
      childcareCount: 6,
      kaigoCount: 153,
      medTotal: 19,
      shelterCount: 11,
      parkCount: 95,
      bunkazaiCount: 5,
      commuteRailRatio: 35.7,
      empManufacturing: 3183,
    },
  },
];

// 各区固有の自然減バイアス r_{w,base} (南区 -0.85%/年 〜 北区 -0.32%/年)
export const WARD_BASE_GROWTH: Record<WardId, number> = {
  sakai: -0.0044,
  kita: -0.0032,
  nishi: -0.0048,
  minami: -0.0085,
  naka: -0.0052,
  higashi: -0.0046,
  mihara: -0.0068,
};

export const GLOSSARY_TERMS: Record<string, { title: string; body: string }> = {
  tfr: {
    title: '合計特殊出生率（TFR）',
    body: '1人の女性が一生の間に生む子どもの数に相当する指標です。堺市の2024年実績は1.24。子育て支援への投資は2年後に出生率へ表れ、10〜15年後に生産年齢人口・市税基盤へ波及します。',
  },
  leverage: {
    title: '民間投資の乗数効果（M_lev）',
    body: '市が投じた都心・産業予算1億円あたり、何倍の民間設備投資・開発を引き出せるかを示す倍率です（基本1.9倍）。容積率緩和やインフラ耐久性の維持により倍率が変動します。',
  },
  valueAdded: {
    title: '1人当たり付加価値額',
    body: '市民・従業者1人あたりが生み出す経済価値（初期467万円 → 堺市基本計画2035年度目標577万円）。この値が伸びるほど、人口減少下でも市税収入を維持しやすくなります。',
  },
  reserve: {
    title: '財政余力・基金と裁量枠',
    body: '市税と社会保障費のバランスから生まれる自由度の高い財源余力です。毎年の裁量枠（Cap）を超えて支出すると市債発行となり、元利償還ペナルティ（係数0.22）で将来の基金を圧迫します。',
  },
};

export const POLICY_EVENTS: PolicyEvent[] = [
  {
    id: 'evt_2028_expo_legacy',
    year: 2028,
    title: '関西・大阪万博レガシー＆南海本線高架化連動',
    description:
      '万博後の広域インバウンド需要と堺駅周辺の再開発機運が高まっています。都心・臨海部への先行投資を行うか、全区の子育て環境へ還元するかを選択してください。',
    category: 'economic',
    choices: [
      {
        id: 'invest_bay_core',
        label: '都心・観光回遊へ重点投資（基金 -25億円）',
        effectSummary: 'T+1〜3年で民間投資+32億円・付加価値+12万円の遅延効果',
        apply: (s) => ({
          reserve: Math.max(0, s.reserve - 25),
          lagEffects: [
            ...s.lagEffects,
            { id: 'evt28_priv', targetYear: 2029, label: '万博レガシー民間投資', metric: 'priv', delta: 32 },
            { id: 'evt28_val', targetYear: 2031, label: '都心回遊付加価値', metric: 'val', delta: 12 },
          ],
        }),
      },
      {
        id: 'invest_child_voucher',
        label: '全92校区 保育・放課後支援拡充（基金 -25億円）',
        effectSummary: 'T+2〜5年で出生率+0.04の遅延効果',
        apply: (s) => ({
          reserve: Math.max(0, s.reserve - 25),
          lagEffects: [
            ...s.lagEffects,
            { id: 'evt28_tfr', targetYear: 2030, label: '全校区保育拡充効果', metric: 'tfr', delta: 0.04 },
          ],
        }),
      },
    ],
  },
  {
    id: 'evt_2031_aging_wave',
    year: 2031,
    title: '団塊ジュニア世代の高齢化・医療介護需要ピーク接近',
    description:
      '南区（高齢化率36.0%）をはじめとする郊外団地で介護・フレイル予防の需要が急増しています。予防投資で将来の介護特会圧力を抑える岐路です。',
    category: 'health',
    choices: [
      {
        id: 'preventive_network',
        label: '地域包括・フレイル予防DX導入（基金 -30億円）',
        effectSummary: 'T+3年で健康寿命+0.45歳・介護費抑制',
        apply: (s) => ({
          reserve: Math.max(0, s.reserve - 30),
          lagEffects: [
            ...s.lagEffects,
            { id: 'evt31_hle', targetYear: 2034, label: '予防DX健康寿命延伸', metric: 'hle', delta: 0.45 },
          ],
        }),
      },
      {
        id: 'fiscal_hold',
        label: '財政健全化を優先し現行枠で対応',
        effectSummary: '基金温存・追加遅延効果なし',
        apply: () => ({}),
      },
    ],
  },
  {
    id: 'evt_2038_nankai_prep',
    year: 2038,
    title: '南海トラフ地震対策・沿岸防災インフラ更新点検',
    description:
      '堺区・西区の臨海部と大和川・石津川流域の老朽インフラ一斉点検時期を迎えました。防災耐久指数に応じて被害・復旧コストが分岐します。',
    category: 'disaster',
    choices: [
      {
        id: 'resilience_upgrade',
        label: '防災強靭化パッケージ実行（基金 -35億円）',
        effectSummary: 'インフラ耐久指数 +8、民間投資信頼感維持',
        apply: (s) => ({
          reserve: Math.max(0, s.reserve - 35),
          durability: Math.min(100, s.durability + 8),
          wards: s.wards.map((w) => ({ ...w, durability: Math.min(100, w.durability + 8) })),
        }),
      },
      {
        id: 'minimal_repair',
        label: '緊急修繕のみ実施（基金維持）',
        effectSummary: 'インフラ耐久指数 -4',
        apply: (s) => ({
          durability: Math.max(30, s.durability - 4),
          wards: s.wards.map((w) => ({ ...w, durability: Math.max(30, w.durability - 4) })),
        }),
      },
    ],
  },
];
