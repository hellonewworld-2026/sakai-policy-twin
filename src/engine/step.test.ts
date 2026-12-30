import { describe, expect, it } from 'vitest';
import {
  computeDiscretionaryCap,
  createInitialSimulationState,
  exportHistoryToCsv,
  parseConfigFromQuery,
  serializeConfigToQuery,
  stepSimulation,
} from './step';
import { TIMELINE } from '../data/wardsData';

describe('Sakai Policy Twin System Dynamics Engine', () => {
  it('initializes with grounded 2026 baseline values (798,089 pop, 7 wards)', () => {
    const state = createInitialSimulationState();
    expect(state.year).toBe(2026);
    expect(state.pop).toBe(798089);
    expect(state.tfr).toBe(1.24);
    expect(state.hle).toBe(73.64);
    expect(state.taxRev).toBe(1675);
    expect(state.socialCost).toBe(971);
    expect(state.wards).toHaveLength(7);
    expect(state.baselineHistory).toHaveLength(TIMELINE.length);
  });

  it('never produces NaN and enforces reserve >= 0 floor even under extreme overspending', () => {
    let state = createInitialSimulationState();
    state = {
      ...state,
      alloc: { child: 240, health: 240, econ: 240, culture: 200, infra: 220 },
      specials: {
        deregulation_maas: true,
        senboku_renewal: true,
        mozu_night_tourism: true,
        bay_carbon_neutral: true,
      },
    };

    for (let i = 0; i < TIMELINE.length - 1; i++) {
      state = stepSimulation(state);
      expect(Number.isNaN(state.pop)).toBe(false);
      expect(Number.isNaN(state.tfr)).toBe(false);
      expect(Number.isNaN(state.hle)).toBe(false);
      expect(Number.isNaN(state.priv)).toBe(false);
      expect(Number.isNaN(state.val)).toBe(false);
      expect(Number.isNaN(state.reserve)).toBe(false);
      expect(state.reserve).toBeGreaterThanOrEqual(0);
      expect(state.tfr).toBeGreaterThanOrEqual(0.98);
      expect(state.tfr).toBeLessThanOrEqual(1.75);
      expect(state.hle).toBeGreaterThanOrEqual(72.5);
      expect(state.hle).toBeLessThanOrEqual(78.8);
    }
    expect(state.year).toBe(2050);
  });

  it('produces higher TFR and lower socialCost when investing in child & health vs Do-Nothing baseline', () => {
    let state = createInitialSimulationState();
    state = {
      ...state,
      alloc: { child: 180, health: 160, econ: 80, culture: 30, infra: 95 },
    };
    for (let i = 0; i < TIMELINE.length - 1; i++) {
      state = stepSimulation(state);
    }
    const baseline2050 = state.baselineHistory[state.baselineHistory.length - 1];
    expect(state.tfr).toBeGreaterThan(baseline2050.tfr);
    expect(state.hle).toBeGreaterThan(baseline2050.hle);
    expect(state.socialCost).toBeLessThan(baseline2050.socialCost);
    expect(state.pop).toBeGreaterThan(baseline2050.pop);
  });

  it('computes discretionary cap safely and serializes/parses URL config', () => {
    expect(computeDiscretionaryCap(1675, 971)).toBe(400);
    const qs = serializeConfigToQuery(
      { child: 150, health: 110, econ: 90, culture: 40, infra: 85 },
      'minami',
      { senboku_renewal: true }
    );
    const parsed = parseConfigFromQuery('?' + qs);
    expect(parsed.alloc?.child).toBe(150);
    expect(parsed.focus).toBe('minami');
    expect(parsed.specials?.senboku_renewal).toBe(true);
  });

  it('exports UTF-8 BOM CSV with all history rows', () => {
    let state = createInitialSimulationState();
    state = stepSimulation(state);
    const csv = exportHistoryToCsv(state);
    expect(csv.startsWith('\uFEFF年度,')).toBe(true);
    expect(csv.split('\n')).toHaveLength(3);
  });
});
