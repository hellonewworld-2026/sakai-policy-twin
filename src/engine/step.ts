// src/engine/step.ts — Pure System Dynamics Simulation Engine (MIT License)
import {
  INITIAL_ALLOC,
  INITIAL_WARDS,
  MISSIONS,
  TIMELINE,
  WARD_BASE_GROWTH,
} from '../data/wardsData';
import type {
  AreaFocus,
  BudgetAllocation,
  HistoryPoint,
  LagEffect,
  MayorRank,
  SimulationState,
  WardId,
  WardState,
} from '../types/simulation';

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function sumBudget(alloc: BudgetAllocation): number {
  return alloc.child + alloc.health + alloc.econ + alloc.culture + alloc.infra;
}

export function getSpecialCost(specials: Record<string, boolean>): number {
  let cost = 0;
  if (specials.deregulation_maas) cost += 12;
  if (specials.senboku_renewal) cost += 15;
  if (specials.mozu_night_tourism) cost += 8;
  if (specials.bay_carbon_neutral) cost += 14;
  return cost;
}

export function computeDiscretionaryCap(taxRev: number, socialCost: number): number {
  const net = 400 + (taxRev - 1675) * 0.42 - (socialCost - 971) * 0.35;
  return Math.max(260, Math.round(net * 10) / 10);
}

export function computeApprovalAndRank(
  tfr: number,
  hle: number,
  priv: number,
  durability: number,
  reserve: number,
  over: number
): { approval: number; rank: MayorRank } {
  const score =
    52 +
    (tfr - 1.24) * 45 +
    (hle - 73.64) * 6.5 +
    (priv - 224) * 0.08 +
    (durability - 75) * 0.55 +
    (reserve > 40 ? 4 : reserve === 0 ? -14 : -4) -
    over * 0.22;
  const approval = Math.round(clamp(score, 12, 98));
  const rank: MayorRank =
    approval >= 78 ? 'S' : approval >= 64 ? 'A' : approval >= 50 ? 'B' : approval >= 36 ? 'C' : 'D';
  return { approval, rank };
}

export function createHistoryPoint(state: Pick<
  SimulationState,
  'stepIdx' | 'year' | 'pop' | 'tfr' | 'hle' | 'priv' | 'val' | 'reserve' | 'taxRev' | 'socialCost' | 'durability' | 'approval'
>): HistoryPoint {
  return {
    stepIdx: state.stepIdx,
    year: state.year,
    pop: state.pop,
    tfr: state.tfr,
    hle: state.hle,
    priv: state.priv,
    val: state.val,
    reserve: state.reserve,
    taxRev: state.taxRev,
    socialCost: state.socialCost,
    durability: state.durability,
    approval: state.approval,
  };
}

export function stepSimulation(prev: SimulationState): SimulationState {
  if (prev.stepIdx >= TIMELINE.length - 1) {
    return prev;
  }

  const nextIdx = prev.stepIdx + 1;
  const nextYear = TIMELINE[nextIdx];
  const dt = nextYear - prev.year;

  // 1. Resolve matured lag effects for this step window
  const matured: LagEffect[] = [];
  const remainingLags: LagEffect[] = [];
  for (const eff of prev.lagEffects) {
    if (eff.targetYear <= nextYear) {
      matured.push(eff);
    } else {
      remainingLags.push(eff);
    }
  }

  const lagPriv = matured.filter((e) => e.metric === 'priv').reduce((acc, e) => acc + e.delta, 0);
  const lagTfr = matured.filter((e) => e.metric === 'tfr').reduce((acc, e) => acc + e.delta, 0);
  const lagHle = matured.filter((e) => e.metric === 'hle').reduce((acc, e) => acc + e.delta, 0);
  const lagVal = matured.filter((e) => e.metric === 'val').reduce((acc, e) => acc + e.delta, 0);

  // Enqueue new lag effects from current budget allocations
  const newLags: LagEffect[] = [];
  if (prev.alloc.child >= 130) {
    newLags.push({
      id: `child_lag_${nextYear}`,
      targetYear: nextYear + 3,
      label: '子育て環境投資の定着波及',
      metric: 'tfr',
      delta: 0.012 * ((prev.alloc.child - 130) / 110),
    });
  }
  if (prev.alloc.health >= 110) {
    newLags.push({
      id: `health_lag_${nextYear}`,
      targetYear: nextYear + 4,
      label: 'フレイル予防の累積効果',
      metric: 'hle',
      delta: 0.08 * ((prev.alloc.health - 110) / 130),
    });
  }
  if (prev.alloc.econ >= 110) {
    newLags.push({
      id: `econ_lag_${nextYear}`,
      targetYear: nextYear + 2,
      label: '産業集積・企業立地波及',
      metric: 'val',
      delta: 4.5 * ((prev.alloc.econ - 110) / 130),
    });
  }

  // 2. Private Investment Leverage Model
  let mLev = 1.9;
  if (prev.specials.deregulation_maas) mLev += 0.45;
  mLev += prev.durability >= 75 ? 0.15 : -0.15;

  const fArea = prev.focus === 'sakai' ? 1.12 : prev.focus === 'industry' ? 1.08 : 1.0;
  const cultMult = prev.specials.mozu_night_tourism ? 0.95 : 0.75;

  const rawPriv = prev.alloc.econ * mLev * fArea + cultMult * prev.alloc.culture + lagPriv;
  const nextPriv = Math.round((0.55 * prev.priv + 0.45 * rawPriv) * 10) / 10;

  // 3. Value Added per Capita (万円)
  const bayBonus = prev.specials.bay_carbon_neutral ? 3.5 : 0;
  const econValDrift = 1.8 + 4.2 * ((prev.alloc.econ - 80) / 160) + 1.2 * ((nextPriv - 224) / 200);
  const nextVal = clamp(
    Math.round((prev.val + dt * (econValDrift + bayBonus) + lagVal) * 10) / 10,
    380,
    760
  );

  // 4. Total Fertility Rate (TFR)
  const senbokuTfrBonus = prev.specials.senboku_renewal ? 0.004 : 0;
  const nextTfr = clamp(
    Math.round((prev.tfr + dt * (-0.008 + 0.024 * ((prev.alloc.child - 105) / 140) + senbokuTfrBonus) + lagTfr) * 1000) / 1000,
    0.98,
    1.75
  );

  // 5. Healthy Life Expectancy (HLE) & Social/Care Cost
  const nextHle = clamp(
    Math.round((prev.hle + dt * (0.03 + 0.14 * ((prev.alloc.health - 85) / 150)) + lagHle) * 100) / 100,
    72.5,
    78.8
  );

  const nextSocialCost = Math.round(
    Math.max(880, 971 + 10.5 * (nextYear - 2026) - 22 * Math.max(0, nextHle - 73.64)) * 10
  ) / 10;

  // 6. Infrastructure Durability
  const infraDrift = (prev.alloc.infra - 90) / 45 - 0.35;
  const nextDurability = clamp(Math.round((prev.durability + dt * infraDrift) * 10) / 10, 35, 100);

  // 7. 7-Ward Population Dynamics
  const rMig = clamp((nextPriv - 224) * 0.000035, -0.003, 0.0055);
  const focusBonusMap: Record<AreaFocus, Partial<Record<WardId, number>>> = {
    balanced: {},
    sakai: { sakai: 0.0022 },
    minami: { minami: 0.0032 },
    kita: { kita: 0.0022, higashi: 0.001 },
    industry: { nishi: 0.002, sakai: 0.0012, mihara: 0.0015 },
  };

  const nextWards: WardState[] = prev.wards.map((w) => {
    const rBase = WARD_BASE_GROWTH[w.id];
    const rFocus = focusBonusMap[prev.focus][w.id] ?? 0;
    const senbokuBoost = prev.specials.senboku_renewal && w.id === 'minami' ? 0.002 : 0;
    const annualRate = rBase + 0.012 * (nextTfr - 1.24) + rMig + rFocus + senbokuBoost;
    const wardPop = Math.max(5000, Math.round(w.pop * Math.pow(1 + annualRate, dt)));

    const wardPrivShare = w.initPop / 798089;
    const wardPrivFocus = (focusBonusMap[prev.focus][w.id] ?? 0) > 0 ? 1.25 : 1.0;
    const wardPriv = Math.round(nextPriv * wardPrivShare * wardPrivFocus * 10) / 10;

    return {
      ...w,
      pop: wardPop,
      priv: wardPriv,
      hle: clamp(Math.round((w.hle + (nextHle - prev.hle)) * 100) / 100, 71.5, 79.5),
      tfr: clamp(Math.round((w.tfr + (nextTfr - prev.tfr)) * 1000) / 1000, 0.9, 1.85),
      durability: clamp(Math.round((w.durability + dt * infraDrift) * 10) / 10, 30, 100),
    };
  });

  const nextPop = nextWards.reduce((sum, w) => sum + w.pop, 0);

  // 8. Municipal Tax, Discretionary Cap & Reserve Penalty
  const nextTaxRev = Math.round(
    1675 * (nextPop / 798089) * (0.65 + 0.35 * (nextVal / 467)) * 10
  ) / 10;

  const cap = computeDiscretionaryCap(nextTaxRev, nextSocialCost);
  const spend = sumBudget(prev.alloc) + getSpecialCost(prev.specials);
  const over = Math.max(0, spend - cap);
  const netFiscal = (nextTaxRev - 1675) * 0.12 - Math.max(0, nextSocialCost - 971) * 0.08;

  let nextReserve = Math.round(
    Math.max(0, prev.reserve + dt * (cap - spend - 0.22 * over + netFiscal)) * 10
  ) / 10;

  const { approval, rank } = computeApprovalAndRank(
    nextTfr,
    nextHle,
    nextPriv,
    nextDurability,
    nextReserve,
    over
  );

  // 9. SimCity-style News Ticker & Mission Unlocks
  const ticker: string[] = [];
  if (nextPriv > prev.priv + 8) {
    ticker.push(`【経済】堺東・臨海部への民間投資が ${nextPriv.toFixed(0)}億円へ拡大！街に高層ビルが建設中`);
  }
  if (nextTfr > prev.tfr + 0.01) {
    ticker.push(`【子育て】出生率が ${nextTfr.toFixed(2)} へ回復基調。北区・東区でファミリー世帯が増加`);
  } else if (nextTfr < 1.15) {
    ticker.push(`【人口】少子化が進行（出生率 ${nextTfr.toFixed(2)}）。子育て・若年居住支援の強化が急務`);
  }
  if (nextDurability < 68) {
    ticker.push(`【警告】インフラ耐久指数が ${nextDurability.toFixed(0)}pt に低下！老朽化対策が求められています`);
  }
  if (over > 0) {
    ticker.push(`【財政】裁量枠を ${over.toFixed(0)}億円超過し市債発行。元利償還が将来基金を圧迫中`);
  } else if (nextReserve === 0) {
    ticker.push(`【緊急】財政基金が枯渇！歳出見直しか成長投資による税収増が必要です`);
  }
  if (matured.length > 0) {
    ticker.push(`【タイムラグ発動】過去の投資効果「${matured[0].label}」が花開きました！`);
  }
  if (ticker.length === 0) {
    ticker.push(`【市政だより ${nextYear}年度】市民支持率 ${approval}%（評価 ${rank}）で安定推移中`);
  }

  const updated: SimulationState = {
    ...prev,
    stepIdx: nextIdx,
    year: nextYear,
    pop: nextPop,
    tfr: nextTfr,
    hle: nextHle,
    priv: nextPriv,
    val: nextVal,
    reserve: nextReserve,
    taxRev: nextTaxRev,
    socialCost: nextSocialCost,
    durability: nextDurability,
    approval,
    rank,
    ticker,
    completedMissions: [...prev.completedMissions],
    lagEffects: [...remainingLags, ...newLags],
    wards: nextWards,
    history: prev.history,
    baselineHistory: prev.baselineHistory,
    eventLog: prev.eventLog,
  };

  // Check newly completed missions
  for (const m of MISSIONS) {
    if (!updated.completedMissions.includes(m.id) && m.check(updated)) {
      updated.completedMissions.push(m.id);
      nextReserve = Math.round((nextReserve + m.rewardReserve) * 10) / 10;
      updated.reserve = nextReserve;
      updated.ticker = [`🏆 公約達成「${m.title}」！ボーナス基金 +${m.rewardReserve}億円獲得`, ...updated.ticker];
    }
  }

  updated.history = [...prev.history, createHistoryPoint(updated)];
  return updated;
}

export function computeDoNothingBaseline(): HistoryPoint[] {
  let sim: SimulationState = {
    stepIdx: 0,
    year: 2026,
    pop: 798089,
    tfr: 1.24,
    hle: 73.64,
    priv: 224,
    val: 467,
    reserve: 120,
    taxRev: 1675,
    socialCost: 971,
    durability: 75,
    approval: 54,
    rank: 'B',
    ticker: ['2026年度 市政スタート'],
    completedMissions: [],
    alloc: { ...INITIAL_ALLOC },
    focus: 'balanced',
    specials: {},
    lagEffects: [],
    wards: INITIAL_WARDS.map((w) => ({ ...w })),
    history: [],
    baselineHistory: [],
    eventLog: [],
  };
  sim.history = [createHistoryPoint(sim)];
  for (let i = 0; i < TIMELINE.length - 1; i++) {
    sim = stepSimulation(sim);
  }
  return sim.history;
}

export function createInitialSimulationState(): SimulationState {
  const baseline = computeDoNothingBaseline();
  const base: SimulationState = {
    stepIdx: 0,
    year: 2026,
    pop: 798089,
    tfr: 1.24,
    hle: 73.64,
    priv: 224,
    val: 467,
    reserve: 120,
    taxRev: 1675,
    socialCost: 971,
    durability: 75,
    approval: 54,
    rank: 'B',
    ticker: ['【2026年度 就任】予算を配分して「次期へ進む」で堺市の未来を切り拓きましょう！'],
    completedMissions: [],
    alloc: { ...INITIAL_ALLOC },
    focus: 'balanced',
    specials: {},
    lagEffects: [],
    wards: INITIAL_WARDS.map((w) => ({ ...w, ground: { ...w.ground } })),
    history: [],
    baselineHistory: baseline,
    eventLog: [],
  };
  base.history = [createHistoryPoint(base)];
  return base;
}

export function serializeConfigToQuery(alloc: BudgetAllocation, focus: AreaFocus, specials: Record<string, boolean>): string {
  const params = new URLSearchParams();
  params.set('c', String(alloc.child));
  params.set('h', String(alloc.health));
  params.set('e', String(alloc.econ));
  params.set('u', String(alloc.culture));
  params.set('i', String(alloc.infra));
  params.set('f', focus);
  const activeSpecials = Object.entries(specials)
    .filter(([, v]) => v)
    .map(([k]) => k);
  if (activeSpecials.length > 0) {
    params.set('s', activeSpecials.join(','));
  }
  return params.toString();
}

export function parseConfigFromQuery(search: string): {
  alloc?: BudgetAllocation;
  focus?: AreaFocus;
  specials?: Record<string, boolean>;
} {
  const params = new URLSearchParams(search);
  if (!params.has('c') && !params.has('f')) return {};
  const alloc: BudgetAllocation = {
    child: clamp(Number(params.get('c') ?? INITIAL_ALLOC.child), 20, 240),
    health: clamp(Number(params.get('h') ?? INITIAL_ALLOC.health), 20, 240),
    econ: clamp(Number(params.get('e') ?? INITIAL_ALLOC.econ), 20, 240),
    culture: clamp(Number(params.get('u') ?? INITIAL_ALLOC.culture), 10, 200),
    infra: clamp(Number(params.get('i') ?? INITIAL_ALLOC.infra), 20, 220),
  };
  const fRaw = params.get('f');
  const validFocus: AreaFocus[] = ['balanced', 'sakai', 'minami', 'kita', 'industry'];
  const focus: AreaFocus = validFocus.includes(fRaw as AreaFocus) ? (fRaw as AreaFocus) : 'balanced';
  const specials: Record<string, boolean> = {};
  const sRaw = params.get('s');
  if (sRaw) {
    for (const k of sRaw.split(',')) {
      if (k) specials[k] = true;
    }
  }
  return { alloc, focus, specials };
}

export function exportHistoryToCsv(state: SimulationState): string {
  const header = ['年度', '総人口(人)', '出生率', '健康寿命(歳)', '民間投資(億円)', '1人当たり付加価値(万円)', '財政余力・基金(億円)', '市税収入(億円)', '社会保障費圧力(億円)', '防災耐久指数', '市民支持率(%)'];
  const rows = state.history.map((h) => [
    h.year,
    h.pop,
    h.tfr.toFixed(2),
    h.hle.toFixed(2),
    h.priv.toFixed(1),
    h.val.toFixed(1),
    h.reserve.toFixed(1),
    h.taxRev.toFixed(1),
    h.socialCost.toFixed(1),
    h.durability.toFixed(1),
    h.approval,
  ]);
  return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
