import React from 'react';
import { AlertTriangle, Minus, Plus, Sparkles } from 'lucide-react';
import {
  AREA_FOCUS_OPTIONS,
  BUDGET_LIMITS,
  BUDGET_PRESETS,
  SPECIAL_POLICIES,
} from '../data/wardsData';
import { BUILD_TOOLS } from '../engine/cityGrid';
import { computeDiscretionaryCap, getSpecialCost, sumBudget } from '../engine/step';
import { useSimulationStore } from '../store/useSimulationStore';
import type { BudgetAllocation } from '../types/simulation';

export const BudgetPanel: React.FC = () => {
  const { sim, activeTool, setActiveTool, setBudget, applyPreset, setFocus, toggleSpecial } =
    useSimulationStore();

  const cap = computeDiscretionaryCap(sim.taxRev, sim.socialCost);
  const baseSpend = sumBudget(sim.alloc);
  const specCost = getSpecialCost(sim.specials);
  const totalSpend = baseSpend + specCost;
  const over = Math.max(0, totalSpend - cap);
  const ratio = Math.min(100, Math.round((totalSpend / cap) * 100));

  return (
    <div className="space-y-5 p-4">
      {/* 2.5D Map Build Tools */}
      <section aria-label="都市建設・整備ツール">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          2.5Dマップ 建設・調査ツール（基金消費）
        </h2>
        <div className="grid grid-cols-2 gap-1.5">
          {BUILD_TOOLS.map((t) => {
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTool(t.id)}
                className={`text-left rounded-lg border p-2 transition cursor-pointer min-h-[44px] ${
                  active
                    ? 'border-teal-700 bg-teal-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900">
                    {t.icon} {t.shortName}
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-blue-700">
                    {t.cost > 0 ? `${t.cost}億` : '無料'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{t.desc}</div>
              </button>
            );
          })}
        </div>
      </section>
      {/* Discretionary Budget Meter */}
      <section aria-label="裁量予算枠メーター" className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
        <div className="flex items-baseline justify-between mb-1.5">
          <span className="text-xs font-bold text-slate-700">年間裁量支出 / 予算枠</span>
          <span className="font-mono-num text-sm font-bold text-slate-900">
            <span className={over > 0 ? 'text-rose-600' : 'text-teal-700'}>{totalSpend}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span>{cap.toFixed(0)}億円</span>
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${
              over > 0 ? 'bg-rose-500' : 'bg-teal-600'
            }`}
            style={{ width: `${ratio}%` }}
          />
        </div>
        {over > 0 ? (
          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-rose-700 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              裁量枠を{over.toFixed(1)}億円超過（市債発行ペナルティ 0.22×超過額が将来基金を圧迫）
            </span>
          </p>
        ) : (
          <p className="mt-1.5 text-[11px] text-slate-500">
            予算枠内（余剰 {(cap - totalSpend).toFixed(1)}億円は基金積立）
          </p>
        )}
      </section>

      {/* 3 Quick Presets */}
      <section aria-label="政策プリセット">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          1タップ配分プリセット
        </h2>
        <div className="grid grid-cols-3 gap-1.5">
          {BUDGET_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center hover:border-teal-600 hover:bg-teal-50/60 transition cursor-pointer"
            >
              <div className="text-xs font-bold text-slate-900 leading-tight">{p.name}</div>
              <div className="text-[10px] text-slate-500 leading-tight mt-0.5 line-clamp-1">
                {p.desc}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5 Sector Sliders with 44x44px Stepper Buttons */}
      <section aria-label="5分野予算配分" className="space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          5分野 予算配分スライダー
        </h2>
        {(Object.keys(BUDGET_LIMITS) as (keyof BudgetAllocation)[]).map((key) => {
          const meta = BUDGET_LIMITS[key];
          const val = sim.alloc[key];
          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`slider-${key}`} className="text-xs font-bold text-slate-800">
                  {meta.label}
                </label>
                <span className="font-mono-num text-sm font-bold text-teal-800 shrink-0">
                  {val}億円
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBudget(key, val - 10)}
                  disabled={val <= meta.min}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                  aria-label={`${meta.shortLabel}を10億円減らす`}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  id={`slider-${key}`}
                  type="range"
                  min={meta.min}
                  max={meta.max}
                  step={5}
                  value={val}
                  onChange={(e) => setBudget(key, Number(e.target.value))}
                  className="policy-slider flex-1"
                />
                <button
                  type="button"
                  onClick={() => setBudget(key, val + 10)}
                  disabled={val >= meta.max}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                  aria-label={`${meta.shortLabel}を10億円増やす`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="text-[10.5px] text-slate-500">{meta.lagText}</div>
            </div>
          );
        })}
      </section>

      {/* Area Focus */}
      <section aria-label="エリア傾斜配分">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          エリア重点戦略
        </h2>
        <div className="space-y-1.5">
          {AREA_FOCUS_OPTIONS.map((opt) => {
            const active = sim.focus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFocus(opt.id)}
                className={`w-full text-left rounded-lg border px-3 py-2 transition cursor-pointer min-h-[44px] ${
                  active
                    ? 'border-teal-700 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{opt.label}</span>
                  {active && (
                    <span className="text-[10px] font-bold text-teal-700 bg-teal-100 px-1.5 py-0.5 rounded">
                      適用中
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Special Policies */}
      <section aria-label="重点特別施策">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          特別施策・規制緩和（追加歳出）
        </h2>
        <div className="space-y-2">
          {SPECIAL_POLICIES.map((sp) => {
            const checked = Boolean(sim.specials[sp.id]);
            return (
              <label
                key={sp.id}
                className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition min-h-[44px] ${
                  checked
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSpecial(sp.id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-900">{sp.title}</span>
                    <span className="font-mono-num text-[11px] font-semibold text-blue-700 shrink-0">
                      +{sp.costPerYear}億/年
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">{sp.summary}</p>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
};
