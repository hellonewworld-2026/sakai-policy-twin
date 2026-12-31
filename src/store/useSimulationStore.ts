import { create } from 'zustand';
import {
  BUDGET_LIMITS,
  BUDGET_PRESETS,
  POLICY_EVENTS,
  TIMELINE,
} from '../data/wardsData';
import {
  BUILD_TOOLS,
  createInitialSakaiGrid,
  type BuildTool,
  type CityTile,
} from '../engine/cityGrid';
import {
  clamp,
  createInitialSimulationState,
  parseConfigFromQuery,
  stepSimulation,
} from '../engine/step';
import type {
  AreaFocus,
  BudgetAllocation,
  PolicyEvent,
  SimulationState,
  WardId,
} from '../types/simulation';

export type MobileTab = 'map' | 'budget' | 'analysis' | 'wards';
export type RightPaneTab = 'inspect' | 'causal' | 'trajectory' | 'wards';
export type IsoLayer = 'normal' | 'value' | 'aging' | 'walk';

const STORAGE_KEY = 'sakai_policy_twin_v2';
const GUIDE_SEEN_KEY = 'sakai_policy_twin_guide_seen';

function loadInitialState(): SimulationState {
  const base = createInitialSimulationState();
  if (typeof window === 'undefined') return base;

  const queryCfg = parseConfigFromQuery(window.location.search);
  if (queryCfg.alloc) {
    return {
      ...base,
      alloc: queryCfg.alloc,
      focus: queryCfg.focus ?? base.focus,
      specials: queryCfg.specials ?? base.specials,
    };
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<SimulationState>;
      if (parsed && typeof parsed.year === 'number' && Array.isArray(parsed.wards) && parsed.wards.length === 7) {
        return {
          ...base,
          ...parsed,
          baselineHistory: base.baselineHistory,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

function persistState(sim: SimulationState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sim));
  } catch {
    // ignore quota errors
  }
}

interface AppStore {
  sim: SimulationState;
  grid: CityTile[][];
  activeTool: BuildTool;
  isoLayer: IsoLayer;
  selectedTileCoord: { x: number; y: number } | null;
  selectedWardId: WardId | null;
  mobileTab: MobileTab;
  rightTab: RightPaneTab;
  kpiExpanded: boolean;
  pendingEvent: PolicyEvent | null;
  triggeredEventIds: string[];
  showGuide: boolean;
  muted: boolean;
  toastMessage: string | null;

  setBudget: (key: keyof BudgetAllocation, value: number) => void;
  applyPreset: (presetId: string) => void;
  setFocus: (focus: AreaFocus) => void;
  toggleSpecial: (id: string) => void;
  advanceStep: () => void;
  runTo2050: () => void;
  resetSimulation: () => void;
  resolveEventChoice: (choiceId: string) => void;

  setActiveTool: (tool: BuildTool) => void;
  setIsoLayer: (layer: IsoLayer) => void;
  applyToolToTile: (x: number, y: number) => 'inspect' | 'build' | 'error';
  selectWard: (id: WardId | null) => void;
  setMobileTab: (tab: MobileTab) => void;
  setRightTab: (tab: RightPaneTab) => void;
  toggleKpiExpanded: () => void;
  setShowGuide: (v: boolean) => void;
  toggleMuted: () => void;
  showToast: (msg: string) => void;
}

export const useSimulationStore = create<AppStore>((set, get) => ({
  sim: loadInitialState(),
  grid: createInitialSakaiGrid(),
  activeTool: 'inspect',
  isoLayer: 'normal',
  selectedTileCoord: { x: 10, y: 6 }, // Default inspect City Hall
  selectedWardId: 'sakai',
  mobileTab: 'map',
  rightTab: 'inspect',
  kpiExpanded: false,
  pendingEvent: null,
  triggeredEventIds: [],
  showGuide:
    typeof window !== 'undefined' ? window.localStorage.getItem(GUIDE_SEEN_KEY) !== '1' : false,
  muted: false,
  toastMessage: null,

  setBudget: (key, value) =>
    set((state) => {
      const lim = BUDGET_LIMITS[key];
      const clamped = Math.round(clamp(value, lim.min, lim.max) / 5) * 5;
      const nextSim = {
        ...state.sim,
        alloc: { ...state.sim.alloc, [key]: clamped },
      };
      persistState(nextSim);
      return { sim: nextSim };
    }),

  applyPreset: (presetId) =>
    set((state) => {
      const preset = BUDGET_PRESETS.find((p) => p.id === presetId);
      if (!preset) return state;
      const nextSim = {
        ...state.sim,
        alloc: { ...preset.alloc },
        focus: preset.focus,
      };
      persistState(nextSim);
      return { sim: nextSim };
    }),

  setFocus: (focus) =>
    set((state) => {
      const nextSim = { ...state.sim, focus };
      persistState(nextSim);
      return { sim: nextSim };
    }),

  toggleSpecial: (id) =>
    set((state) => {
      const nextSim = {
        ...state.sim,
        specials: { ...state.sim.specials, [id]: !state.sim.specials[id] },
      };
      persistState(nextSim);
      return { sim: nextSim };
    }),

  advanceStep: () => {
    const state = get();
    if (state.sim.stepIdx >= TIMELINE.length - 1) return;
    const nextSim = stepSimulation(state.sim);
    const evt = POLICY_EVENTS.find(
      (e) => e.year <= nextSim.year && !state.triggeredEventIds.includes(e.id)
    );
    persistState(nextSim);
    set({
      sim: nextSim,
      pendingEvent: evt ?? null,
      triggeredEventIds: evt ? [...state.triggeredEventIds, evt.id] : state.triggeredEventIds,
    });
  },

  runTo2050: () => {
    let cur = get().sim;
    while (cur.stepIdx < TIMELINE.length - 1) {
      cur = stepSimulation(cur);
    }
    persistState(cur);
    set({ sim: cur, pendingEvent: null });
  },

  resetSimulation: () => {
    const fresh = createInitialSimulationState();
    persistState(fresh);
    set({
      sim: fresh,
      grid: createInitialSakaiGrid(),
      pendingEvent: null,
      triggeredEventIds: [],
      selectedTileCoord: { x: 10, y: 6 },
      selectedWardId: 'sakai',
    });
  },

  resolveEventChoice: (choiceId) =>
    set((state) => {
      const evt = state.pendingEvent;
      if (!evt) return state;
      const choice = evt.choices.find((c) => c.id === choiceId);
      if (!choice) return { pendingEvent: null };
      const patch = choice.apply(state.sim);
      const nextSim: SimulationState = {
        ...state.sim,
        ...patch,
        eventLog: [
          ...state.sim.eventLog,
          { year: state.sim.year, title: evt.title, choiceLabel: choice.label },
        ],
      };
      persistState(nextSim);
      return { sim: nextSim, pendingEvent: null };
    }),

  setActiveTool: (activeTool) => set({ activeTool }),
  setIsoLayer: (isoLayer) => set({ isoLayer }),

  applyToolToTile: (x, y) => {
    const state = get();
    const row = state.grid[y];
    const tile = row?.[x];
    if (!tile) return 'error';

    if (state.activeTool === 'inspect') {
      set({
        selectedTileCoord: { x, y },
        selectedWardId: tile.wardId,
        rightTab: 'inspect',
      });
      return 'inspect';
    }

    const toolMeta = BUILD_TOOLS.find((t) => t.id === state.activeTool);
    if (!toolMeta) return 'error';

    if (tile.protected) {
      state.showToast(`「${tile.label}」は保全・鉄道/河川区域のため改変できません`);
      set({ selectedTileCoord: { x, y }, selectedWardId: tile.wardId });
      return 'error';
    }

    if (state.sim.reserve < toolMeta.cost) {
      state.showToast(`基金不足です（必要: ${toolMeta.cost}億円 / 残高: ${state.sim.reserve.toFixed(0)}億円）`);
      return 'error';
    }

    // Clone grid row & tile
    const nextGrid = state.grid.map((r, ry) => (ry === y ? [...r] : r));
    const nextTile: CityTile = { ...tile };

    let popDelta = 0;
    let valDelta = 0;
    let privDelta = 0;
    let durDelta = 0;

    if (state.activeTool === 'bulldoze') {
      nextTile.type = 'vacant';
      nextTile.label = `${tile.wardName} 整備予定地（更地）`;
      nextTile.desc = '再編のために整理された区画。住宅や商業・公共施設を建設できます。';
      nextTile.height = 0.15;
      nextTile.val = 34;
    } else if (state.activeTool === 'res_high') {
      nextTile.type = 'res_high';
      nextTile.label = `${tile.wardName} 都市型マンション`;
      nextTile.desc = '若年・子育て世帯の定住を促す高層集合住宅。';
      nextTile.height = 2.4;
      nextTile.val = Math.min(98, tile.val + 18);
      nextTile.walk = Math.min(98, tile.walk + 10);
      nextTile.aging = Math.max(12, tile.aging - 10);
      popDelta = 450;
    } else if (state.activeTool === 'res_low') {
      nextTile.type = 'res_low';
      nextTile.label = `${tile.wardName} 戸建住宅街`;
      nextTile.desc = '緑豊かでゆとりある戸建て住宅区画。';
      nextTile.height = 0.75;
      nextTile.val = Math.min(90, tile.val + 10);
      nextTile.aging = Math.max(14, tile.aging - 6);
      popDelta = 220;
    } else if (state.activeTool === 'com_high') {
      nextTile.type = 'com_high';
      nextTile.label = `${tile.wardName} 商業・オフィスビル`;
      nextTile.desc = '民間活力による複合商業・業務拠点。付加価値額と市税を押し上げます。';
      nextTile.height = 2.9;
      nextTile.val = Math.min(99, tile.val + 26);
      nextTile.walk = Math.min(99, tile.walk + 16);
      valDelta = 3.5;
      privDelta = 8;
    } else if (state.activeTool === 'public') {
      nextTile.type = 'public';
      nextTile.label = `${tile.wardName} 公共・医療福祉センター`;
      nextTile.desc = '保育・医療・防災避難機能を兼ね備えた地域公共拠点。';
      nextTile.height = 2.0;
      nextTile.val = Math.min(95, tile.val + 16);
      nextTile.walk = Math.min(95, tile.walk + 14);
      durDelta = 1.5;
    } else if (state.activeTool === 'mobility') {
      nextTile.type = 'mobility';
      nextTile.label = `${tile.wardName} 交通ハブ・自動運転MaaS`;
      nextTile.desc = '駅・バス・自転車を結ぶ次世代モビリティ拠点。周辺回遊性を向上。';
      nextTile.height = 1.05;
      nextTile.val = Math.min(96, tile.val + 16);
      nextTile.walk = 96;
      valDelta = 2.0;
      durDelta = 1.0;
    } else if (state.activeTool === 'park') {
      nextTile.type = 'park';
      nextTile.label = `${tile.wardName} 都市公園・水辺緑地`;
      nextTile.desc = '健康づくり・防災オープンスペースとなる公園緑地。';
      nextTile.height = 0.45;
      nextTile.val = Math.min(92, tile.val + 12);
      nextTile.walk = Math.min(96, tile.walk + 18);
      durDelta = 0.8;
    }

    nextGrid[y][x] = nextTile;

    const nextWards = state.sim.wards.map((w) =>
      w.id === tile.wardId
        ? {
            ...w,
            pop: w.pop + popDelta,
            priv: Math.round((w.priv + privDelta) * 10) / 10,
            durability: clamp(Math.round((w.durability + durDelta) * 10) / 10, 30, 100),
          }
        : w
    );

    const nextSim: SimulationState = {
      ...state.sim,
      pop: state.sim.pop + popDelta,
      val: clamp(Math.round((state.sim.val + valDelta) * 10) / 10, 380, 760),
      priv: Math.round((state.sim.priv + privDelta) * 10) / 10,
      durability: clamp(Math.round((state.sim.durability + durDelta) * 10) / 10, 35, 100),
      reserve: Math.round((state.sim.reserve - toolMeta.cost) * 10) / 10,
      wards: nextWards,
      ticker: [
        `【建設】${tile.wardName}に「${toolMeta.name}」を整備（-${toolMeta.cost}億円）`,
        ...state.sim.ticker.slice(0, 3),
      ],
    };

    persistState(nextSim);
    state.showToast(`${nextTile.label} を建設しました（-${toolMeta.cost}億円）`);
    set({
      grid: nextGrid,
      sim: nextSim,
      selectedTileCoord: { x, y },
      selectedWardId: tile.wardId,
    });
    return 'build';
  },

  selectWard: (selectedWardId) => set({ selectedWardId }),
  setMobileTab: (mobileTab) => set({ mobileTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  toggleKpiExpanded: () => set((state) => ({ kpiExpanded: !state.kpiExpanded })),
  setShowGuide: (showGuide) => {
    if (!showGuide && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
      } catch {
        // ignore
      }
    }
    set({ showGuide });
  },
  toggleMuted: () => set((state) => ({ muted: !state.muted })),
  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null });
      }
    }, 2600);
  },
}));
