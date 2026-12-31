import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FastForward,
  HelpCircle,
  Play,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { GLOSSARY_TERMS, TIMELINE } from '../data/wardsData';
import { computeDiscretionaryCap, exportHistoryToCsv, getSpecialCost, serializeConfigToQuery, sumBudget } from '../engine/step';
import { useSimulationStore } from '../store/useSimulationStore';

export const HeaderKpiBar: React.FC = () => {
  const {
    sim,
    kpiExpanded,
    toggleKpiExpanded,
    advanceStep,
    runTo2050,
    resetSimulation,
    setShowGuide,
  } = useSimulationStore();

  const [copied, setCopied] = useState(false);
  const [activeTerm, setActiveTerm] = useState<string | null>(null);

  const isEnd = sim.stepIdx >= TIMELINE.length - 1;
  const nextDt = isEnd ? 0 : TIMELINE[sim.stepIdx + 1] - sim.year;

  const cap = computeDiscretionaryCap(sim.taxRev, sim.socialCost);
  const spend = sumBudget(sim.alloc) + getSpecialCost(sim.specials);
  const remaining = Math.round((cap - spend) * 10) / 10;

  const baselineNow = sim.baselineHistory[sim.stepIdx];
  const popDiff = baselineNow ? sim.pop - baselineNow.pop : 0;

  const handleShare = async () => {
    const qs = serializeConfigToQuery(sim.alloc, sim.focus, sim.specials);
    const url = `${window.location.origin}${window.location.pathname}?${qs}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.history.replaceState(null, '', `?${qs}`);
    }
  };

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(sim);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakai_policy_twin_${sim.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {/* Desktop & Tablet Header (>= 640px) */}
      <header className="hidden sm:flex items-center justify-between gap-3 bg-white border-b border-slate-200 px-4 py-2.5 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white font-bold text-sm">
              堺
            </span>
            <div>
              <h1 className="text-sm font-bold text-slate-900 leading-tight">Sakai Policy Twin</h1>
              <p className="text-[11px] text-slate-500 leading-tight">堺市政策経営デジタルツイン</p>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-200 mx-1 hidden lg:block" />

          {/* 6 Key Metrics + Mayor Rank */}
          <div className="hidden lg:flex items-center gap-4">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white shrink-0">
              <span className="text-[10px] text-slate-300 font-bold">評価</span>
              <span className="font-mono-num text-base font-extrabold text-amber-400 leading-none">
                {sim.rank}
              </span>
              <span className="font-mono-num text-[11px] text-teal-300 font-bold">
                {sim.approval}%
              </span>
            </div>
            <KpiChip
              label="年度"
              value={`${sim.year}年度`}
              sub={`${sim.stepIdx + 1}/${TIMELINE.length}`}
              highlight
            />
            <KpiChip
              label="総人口"
              value={`${sim.pop.toLocaleString()}人`}
              sub={popDiff !== 0 ? `基準比 ${popDiff > 0 ? '+' : ''}${popDiff.toLocaleString()}` : '7区合計'}
              trend={popDiff >= 0 ? 'up' : 'down'}
            />
            <KpiChip
              label="出生率"
              value={sim.tfr.toFixed(2)}
              sub="2024実績 1.24"
              termKey="tfr"
              onTermClick={setActiveTerm}
            />
            <KpiChip
              label="健康寿命"
              value={`${sim.hle.toFixed(2)}歳`}
              sub={`介護圧 ${sim.socialCost.toFixed(0)}億`}
            />
            <KpiChip
              label="民間投資"
              value={`${sim.priv.toFixed(0)}億円`}
              sub={`付加価値 ${sim.val.toFixed(0)}万円`}
              termKey="valueAdded"
              onTermClick={setActiveTerm}
            />
            <KpiChip
              label="財政余力"
              value={`${sim.reserve.toFixed(0)}億円`}
              sub={`裁量残 ${remaining >= 0 ? '+' : ''}${remaining}億`}
              trend={remaining < 0 ? 'down' : 'up'}
              termKey="reserve"
              onTermClick={setActiveTerm}
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={advanceStep}
            disabled={isEnd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isEnd ? '2050年到達' : `次期へ進む (+${nextDt}年)`}
          </button>

          <button
            type="button"
            onClick={runTo2050}
            disabled={isEnd}
            className="hidden md:inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 transition cursor-pointer"
            title="2050年まで一括シミュレーション"
          >
            <FastForward className="w-3.5 h-3.5" />
            2050へ
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            aria-label="現在の政策設定URLをコピー"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{copied ? 'コピー済' : '共有'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            aria-label="シミュレーション結果をCSV出力"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            aria-label="操作ガイドを開く"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetSimulation}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
            aria-label="2026年初期状態にリセット"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* SimCity News Ticker (Desktop) */}
      <div className="hidden sm:flex items-center gap-2 bg-slate-900 text-slate-100 px-4 py-1 text-xs shrink-0 overflow-hidden">
        <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[10px] shrink-0">
          市政ニュース
        </span>
        <span className="truncate font-medium">
          {sim.ticker[0]}
        </span>
        <span className="ml-auto text-[11px] text-teal-300 font-mono-num shrink-0">
          達成公約: {sim.completedMissions.length}/5
        </span>
      </div>

      {/* Mobile Compact KPI Pill (<= 639px) */}
      <div className="sm:hidden fixed top-2.5 inset-x-2.5 z-30 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-slate-300 rounded-2xl shadow-lg px-3 py-1.5">
          <button
            type="button"
            onClick={toggleKpiExpanded}
            className="w-full flex items-center justify-between gap-2 text-left min-h-[36px]"
            aria-expanded={kpiExpanded}
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="px-2 py-0.5 rounded-md bg-slate-900 text-amber-400 font-mono-num text-xs font-extrabold shrink-0">
                {sim.rank} {sim.approval}%
              </span>
              <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono-num text-xs font-bold shrink-0">
                {sim.year}
              </span>
              <span className="font-mono-num text-xs font-bold text-slate-900 truncate">
                {(sim.pop / 10000).toFixed(1)}万
              </span>
              <span
                className={`font-mono-num text-xs font-semibold shrink-0 ${
                  remaining < 0 ? 'text-rose-600' : 'text-blue-700'
                }`}
              >
                残{remaining >= 0 ? '+' : ''}{remaining}億
              </span>
            </div>
            {kpiExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            )}
          </button>

          {kpiExpanded && (
            <div className="mt-2 pt-2 border-t border-slate-200 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-slate-500 text-[10px]">健康寿命</div>
                <div className="font-mono-num font-bold text-slate-900">{sim.hle.toFixed(2)}歳</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">民間投資</div>
                <div className="font-mono-num font-bold text-blue-700">{sim.priv.toFixed(0)}億円</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">付加価値</div>
                <div className="font-mono-num font-bold text-slate-900">{sim.val.toFixed(0)}万円</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">財政余力</div>
                <div className="font-mono-num font-bold text-teal-700">{sim.reserve.toFixed(0)}億円</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">市税収入</div>
                <div className="font-mono-num font-bold text-slate-900">{sim.taxRev.toFixed(0)}億円</div>
              </div>
              <div className="flex items-end justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                >
                  ガイド
                </button>
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-[11px] font-medium"
                >
                  初期化
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Glossary Popover Modal */}
      {activeTerm && GLOSSARY_TERMS[activeTerm] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setActiveTerm(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="glossary-title"
            className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="glossary-title" className="text-base font-bold text-slate-900 mb-2">
              {GLOSSARY_TERMS[activeTerm].title}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed mb-4">
              {GLOSSARY_TERMS[activeTerm].body}
            </p>
            <button
              type="button"
              onClick={() => setActiveTerm(null)}
              className="w-full rounded-lg bg-teal-700 text-white py-2.5 text-sm font-semibold hover:bg-teal-800 cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface KpiChipProps {
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
  trend?: 'up' | 'down';
  termKey?: string;
  onTermClick?: (k: string) => void;
}

const KpiChip: React.FC<KpiChipProps> = ({
  label,
  value,
  sub,
  highlight,
  trend,
  termKey,
  onTermClick,
}) => (
  <div className="flex flex-col">
    <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
      <span>{label}</span>
      {termKey && onTermClick && (
        <button
          type="button"
          onClick={() => onTermClick(termKey)}
          className="text-slate-400 hover:text-teal-700 cursor-pointer"
          aria-label={`${label}の解説を表示`}
        >
          <HelpCircle className="w-3 h-3" />
        </button>
      )}
    </div>
    <div
      className={`font-mono-num text-sm font-bold leading-tight ${
        highlight
          ? 'text-teal-800'
          : trend === 'down'
          ? 'text-rose-600'
          : 'text-slate-900'
      }`}
    >
      {value}
    </div>
    <div className="text-[10px] text-slate-500 leading-tight">{sub}</div>
  </div>
);
