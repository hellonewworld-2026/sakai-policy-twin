import { create } from 'zustand';
import {
  BUDGET_LIMITS,
  BUDGET_PRESETS,
  POLICY_EVENTS,
  TIMELINE,
} from '../data/wardsData';
import {
  clamp,
  createInitialSimulationState,
  parseConfigFromQuery,
  stepSimulation,
} from '../engine/step';
import type {
  AreaFocus,
  BudgetAllocation,
  MapGranularity,
  MapLayer,
  PolicyEvent,
  SimulationState,
  WardId,
} from '../types/simulation';

export type MobileTab = 'map' | 'budget' | 'analysis' | 'wards';
export type RightPaneTab = 'causal' | 'trajectory' | 'wards' | 'history';
export type SheetSnap = 'peek' | 'half' | 'full';

export interface SelectedDistrict {
  id: string;
  name: string;
  ward: string;
  wardId: WardId;
  pop: number;
  agingRate: number;
  childRate: number;
  density: number;
  childcare: number;
  kaigo: number;
  med: number;
  shelter: number;
  park: number;
  lat: number;
  lng: number;
}

const STORAGE_KEY = 'sakai_policy_twin_v1';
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
  mapLayer: MapLayer;
  mapGranularity: MapGranularity;
  use3DBuildings: boolean;
  useAerial: boolean;
  selectedWardId: WardId | null;
  selectedDistrict: SelectedDistrict | null;
  mobileTab: MobileTab;
  rightTab: RightPaneTab;
  sheetSnap: SheetSnap;
  kpiExpanded: boolean;
  pendingEvent: PolicyEvent | null;
  triggeredEventIds: string[];
  showGuide: boolean;

  setBudget: (key: keyof BudgetAllocation, value: number) => void;
  applyPreset: (presetId: string) => void;
  setFocus: (focus: AreaFocus) => void;
  toggleSpecial: (id: string) => void;
  advanceStep: () => void;
  runTo2050: () => void;
  resetSimulation: () => void;
  resolveEventChoice: (choiceId: string) => void;

  setMapLayer: (layer: MapLayer) => void;
  setMapGranularity: (g: MapGranularity) => void;
  setUse3DBuildings: (v: boolean) => void;
  setUseAerial: (v: boolean) => void;
  selectWard: (id: WardId | null) => void;
  selectDistrict: (d: SelectedDistrict | null) => void;
  setMobileTab: (tab: MobileTab) => void;
  setRightTab: (tab: RightPaneTab) => void;
  setSheetSnap: (snap: SheetSnap) => void;
  toggleKpiExpanded: () => void;
  setShowGuide: (v: boolean) => void;
}

export const useSimulationStore = create<AppStore>((set, get) => ({
  sim: loadInitialState(),
  mapLayer: 'econ',
  mapGranularity: 'wards',
  use3DBuildings: true,
  useAerial: false,
  selectedWardId: null,
  selectedDistrict: null,
  mobileTab: 'map',
  rightTab: 'causal',
  sheetSnap: 'half',
  kpiExpanded: false,
  pendingEvent: null,
  triggeredEventIds: [],
  showGuide:
    typeof window !== 'undefined' ? window.localStorage.getItem(GUIDE_SEEN_KEY) !== '1' : false,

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
      pendingEvent: null,
      triggeredEventIds: [],
      selectedWardId: null,
      selectedDistrict: null,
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

  setMapLayer: (mapLayer) => set({ mapLayer }),
  setMapGranularity: (mapGranularity) => set({ mapGranularity, selectedDistrict: null }),
  setUse3DBuildings: (use3DBuildings) => set({ use3DBuildings }),
  setUseAerial: (useAerial) => set({ useAerial }),
  selectWard: (selectedWardId) => set({ selectedWardId, selectedDistrict: null }),
  selectDistrict: (selectedDistrict) =>
    set({
      selectedDistrict,
      selectedWardId: selectedDistrict ? selectedDistrict.wardId : get().selectedWardId,
    }),
  setMobileTab: (mobileTab) =>
    set((state) => ({
      mobileTab,
      sheetSnap: mobileTab === 'map' ? 'peek' : state.sheetSnap === 'peek' ? 'half' : state.sheetSnap,
    })),
  setRightTab: (rightTab) => set({ rightTab }),
  setSheetSnap: (sheetSnap) => set({ sheetSnap }),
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
}));
