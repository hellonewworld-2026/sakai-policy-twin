import React, { useEffect, useRef, useState } from 'react';
import {
  Chart,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  CategoryScale,
  Tooltip,
} from 'chart.js';
import { Activity, Award, CheckCircle2, Clock, GitBranch } from 'lucide-react';
import { MISSIONS } from '../data/wardsData';
import { useSimulationStore } from '../store/useSimulationStore';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler
);

type ChartMetric = 'pop' | 'tfr' | 'hle' | 'priv' | 'reserve';

const METRIC_INFO: Record<
  ChartMetric,
  { label: string; unit: string; color: string; extract: (h: { pop: number; tfr: number; hle: number; priv: number; reserve: number }) => number }
> = {
  pop: { label: '総人口', unit: '人', color: '#0F766E', extract: (h) => h.pop },
  tfr: { label: '合計特殊出生率', unit: '', color: '#0D9488', extract: (h) => h.tfr },
  hle: { label: '健康寿命', unit: '歳', color: '#115E59', extract: (h) => h.hle },
  priv: { label: '民間投資誘発', unit: '億円', color: '#1D4ED8', extract: (h) => h.priv },
  reserve: { label: '財政余力・基金', unit: '億円', color: '#2563EB', extract: (h) => h.reserve },
};

export const TrajectoryChart: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const [metric, setMetric] = useState<ChartMetric>('pop');
  const { sim } = useSimulationStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const info = METRIC_INFO[metric];
    const labels = sim.baselineHistory.map((h) => `${h.year}`);
    const baselineData = sim.baselineHistory.map((h) => info.extract(h));
    const currentData = sim.baselineHistory.map((_, idx) => {
      const pt = sim.history[idx];
      return pt ? info.extract(pt) : null;
    });

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: '現在の政策シナリオ',
            data: currentData,
            borderColor: info.color,
            backgroundColor: `${info.color}20`,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.25,
          },
          {
            label: '現状維持（Do Nothing）',
            data: baselineData,
            borderColor: '#94A3B8',
            borderDash: [5, 4],
            borderWidth: 1.8,
            pointRadius: 2,
            fill: false,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 12, font: { size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed.y;
                if (v === null) return '';
                return `${ctx.dataset.label}: ${v.toLocaleString()}${info.unit}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 },
            grid: { display: false },
          },
          y: {
            ticks: { font: { size: 10 } },
            grid: { color: '#E2E8F0' },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [metric, sim.history, sim.baselineHistory]);

  const latest = sim.history[sim.history.length - 1];
  const baseAtStep = sim.baselineHistory[sim.stepIdx];
  const diffVal = latest && baseAtStep ? METRIC_INFO[metric].extract(latest) - METRIC_INFO[metric].extract(baseAtStep) : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-teal-700" />
          2050年長期推移（現状維持ベースライン比較）
        </h3>
      </div>

      {/* 1-Metric Switcher */}
      <div className="flex flex-wrap gap-1">
        {(Object.keys(METRIC_INFO) as ChartMetric[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMetric(m)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer min-h-[34px] ${
              metric === m
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {METRIC_INFO[m].label}
          </button>
        ))}
      </div>

      {/* Diff Pill */}
      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between text-xs">
        <span className="text-slate-600">{sim.year}年時点 現状維持比</span>
        <span
          className={`font-mono-num font-bold ${
            diffVal > 0 ? 'text-teal-700' : diffVal < 0 ? 'text-rose-600' : 'text-slate-600'
          }`}
        >
          {diffVal > 0 ? '+' : ''}
          {metric === 'tfr' || metric === 'hle' ? diffVal.toFixed(2) : diffVal.toLocaleString()}
          {METRIC_INFO[metric].unit}
        </span>
      </div>

      <div className="h-56 w-full relative">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
};

export const CausalMapPanel: React.FC = () => {
  const { sim } = useSimulationStore();
  const baseAtStep = sim.baselineHistory[sim.stepIdx];

  const privDiff = baseAtStep ? sim.priv - baseAtStep.priv : 0;
  const tfrDiff = baseAtStep ? sim.tfr - baseAtStep.tfr : 0;
  const hleDiff = baseAtStep ? sim.hle - baseAtStep.hle : 0;

  return (
    <div className="space-y-4">
      {/* Mayor Missions */}
      <div>
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2">
          <Award className="w-3.5 h-3.5 text-amber-600" />
          市長公約ミッション ({sim.completedMissions.length}/{MISSIONS.length})
        </h3>
        <div className="space-y-1.5">
          {MISSIONS.map((m) => {
            const done = sim.completedMissions.includes(m.id);
            return (
              <div
                key={m.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                  done
                    ? 'border-teal-600 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${done ? 'text-teal-600' : 'text-slate-300'}`}
                  />
                  <div className="min-w-0">
                    <div className="font-bold truncate">{m.title}</div>
                    <div className="text-[10.5px] text-slate-500 truncate">{m.desc}</div>
                  </div>
                </div>
                <span className="font-mono-num text-[10.5px] font-bold text-amber-700 shrink-0">
                  +{m.rewardReserve}億
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2">
          <GitBranch className="w-3.5 h-3.5 text-teal-700" />
          システムダイナミクス因果ループ
        </h3>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <svg viewBox="0 0 340 215" className="w-full h-auto" role="img" aria-label="予算投資から将来人口・財政への因果関係マップ">
            {/* Links */}
            <path d="M95,28 C135,28 135,48 175,48" fill="none" stroke="#0F766E" strokeWidth="2" />
            <path d="M95,74 C135,74 135,96 175,96" fill="none" stroke="#115E59" strokeWidth="2" />
            <path d="M95,122 C135,122 135,144 175,144" fill="none" stroke="#1D4ED8" strokeWidth="2" />
            <path d="M95,172 C140,172 140,144 175,144" fill="none" stroke="#4B5563" strokeWidth="1.5" strokeDasharray="3 2" />
            <path d="M250,48 C275,48 275,96 290,96" fill="none" stroke="#0F766E" strokeWidth="1.8" />
            <path d="M250,96 L290,96" fill="none" stroke="#115E59" strokeWidth="1.8" />
            <path d="M250,144 C275,144 275,96 290,96" fill="none" stroke="#1D4ED8" strokeWidth="1.8" />

            {/* Left: Inputs */}
            <g>
              <rect x="6" y="14" width="88" height="28" rx="6" fill="#F0FDFA" stroke="#0F766E" />
              <text x="50" y="32" textAnchor="middle" fontSize="10" fontWeight="700" fill="#115E59">
                子育て {sim.alloc.child}億
              </text>
            </g>
            <g>
              <rect x="6" y="60" width="88" height="28" rx="6" fill="#F0FDFA" stroke="#115E59" />
              <text x="50" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#115E59">
                健康予防 {sim.alloc.health}億
              </text>
            </g>
            <g>
              <rect x="6" y="108" width="88" height="28" rx="6" fill="#EFF6FF" stroke="#1D4ED8" />
              <text x="50" y="126" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1E3A8A">
                都心産業 {sim.alloc.econ}億
              </text>
            </g>
            <g>
              <rect x="6" y="158" width="88" height="28" rx="6" fill="#F8FAFC" stroke="#64748B" />
              <text x="50" y="176" textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">
                防災・文化 {sim.alloc.infra + sim.alloc.culture}億
              </text>
            </g>

            {/* Middle: Intermediate */}
            <g>
              <rect x="175" y="34" width="76" height="28" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="213" y="47" textAnchor="middle" fontSize="9" fill="#64748B">出生率 T+2~15</text>
              <text x="213" y="58" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">
                {sim.tfr.toFixed(2)} ({tfrDiff >= 0 ? '+' : ''}{tfrDiff.toFixed(2)})
              </text>
            </g>
            <g>
              <rect x="175" y="82" width="76" height="28" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="213" y="95" textAnchor="middle" fontSize="9" fill="#64748B">健康寿命 T+3~12</text>
              <text x="213" y="106" textAnchor="middle" fontSize="10" fontWeight="700" fill="#115E59">
                {sim.hle.toFixed(2)} ({hleDiff >= 0 ? '+' : ''}{hleDiff.toFixed(2)})
              </text>
            </g>
            <g>
              <rect x="175" y="130" width="76" height="28" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="213" y="143" textAnchor="middle" fontSize="9" fill="#64748B">民間投資 T+1~6</text>
              <text x="213" y="154" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1D4ED8">
                {sim.priv.toFixed(0)}億 ({privDiff >= 0 ? '+' : ''}{privDiff.toFixed(0)})
              </text>
            </g>

            {/* Right: Core Loop Outcome */}
            <g>
              <rect x="290" y="64" width="46" height="64" rx="8" fill="#0F766E" />
              <text x="313" y="86" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FFFFFF">市税</text>
              <text x="313" y="99" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#CCFBF1">{sim.taxRev.toFixed(0)}</text>
              <text x="313" y="114" textAnchor="middle" fontSize="8.5" fill="#99F6E4">基金{sim.reserve.toFixed(0)}</text>
            </g>
          </svg>
        </div>
      </div>

      {/* Active LagEffect Queue */}
      <div>
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2">
          <Clock className="w-3.5 h-3.5 text-blue-700" />
          待機中のタイムラグ効果キュー ({sim.lagEffects.length}件)
        </h3>
        {sim.lagEffects.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
            現在待機中の遅延効果はありません。重点投資やイベント選択で将来の効果キューが蓄積されます。
          </p>
        ) : (
          <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {sim.lagEffects.slice(0, 8).map((eff) => (
              <li
                key={eff.id}
                className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
              >
                <div>
                  <span className="font-mono-num font-bold text-blue-700 mr-1.5">
                    {eff.targetYear}年
                  </span>
                  <span className="text-slate-700">{eff.label}</span>
                </div>
                <span className="font-mono-num font-semibold text-teal-700">
                  +{eff.delta.toFixed(eff.metric === 'tfr' ? 3 : 1)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
