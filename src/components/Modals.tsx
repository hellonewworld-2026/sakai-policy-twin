import React, { useEffect, useRef, useState } from 'react';
import { Award, RotateCcw, Sparkles, X } from 'lucide-react';
import { MISSIONS } from '../data/wardsData';
import { useSimulationStore } from '../store/useSimulationStore';

export const Modals: React.FC = () => {
  const { sim, pendingEvent, resolveEventChoice, showGuide, setShowGuide, resetSimulation } =
    useSimulationStore();
  const guideDialogRef = useRef<HTMLDialogElement | null>(null);
  const eventDialogRef = useRef<HTMLDialogElement | null>(null);
  const endingDialogRef = useRef<HTMLDialogElement | null>(null);
  const [endingDismissed, setEndingDismissed] = useState(false);

  useEffect(() => {
    if (sim.year < 2050) setEndingDismissed(false);
  }, [sim.year]);

  useEffect(() => {
    const dlg = guideDialogRef.current;
    if (!dlg) return;
    if (showGuide && !dlg.open) dlg.showModal();
    else if (!showGuide && dlg.open) dlg.close();
  }, [showGuide]);

  useEffect(() => {
    const dlg = eventDialogRef.current;
    if (!dlg) return;
    if (pendingEvent && !dlg.open) dlg.showModal();
    else if (!pendingEvent && dlg.open) dlg.close();
  }, [pendingEvent]);

  const showEnding = sim.year === 2050 && !pendingEvent && !endingDismissed;
  useEffect(() => {
    const dlg = endingDialogRef.current;
    if (!dlg) return;
    if (showEnding && !dlg.open) dlg.showModal();
    else if (!showEnding && dlg.open) dlg.close();
  }, [showEnding]);

  const base2050 = sim.baselineHistory[sim.baselineHistory.length - 1];
  const popDiff = base2050 ? sim.pop - base2050.pop : 0;

  return (
    <>
      {/* First-Run 3-Step Onboarding Guide */}
      <dialog
        ref={guideDialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setShowGuide(false);
        }}
        aria-labelledby="guide-title"
        className="m-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl max-w-md w-[calc(100%-2rem)] backdrop:bg-slate-900/50"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                堺市長就任ブリーフィング
              </span>
              <h2 id="guide-title" className="text-lg font-bold text-slate-900 mt-1">
                Sakai Policy Twin へようこそ
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="ガイドを閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            あなたは堺市長です。公式推計人口（798,089人）・令和8年度予算・92小学校区統計をもとに、2050年まで街を成長・持続させましょう！
          </p>

          <ol className="space-y-2.5 text-xs mb-5">
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                1
              </span>
              <div>
                <div className="font-bold text-slate-900">予算配分＆特区プロジェクト建設</div>
                <div className="text-slate-600 mt-0.5">
                  投資に応じて2.5Dマップ上の商業・住宅・ランドマークが成長します。
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                2
              </span>
              <div>
                <div className="font-bold text-slate-900">「次期へ進む」でタイムラグを攻略</div>
                <div className="text-slate-600 mt-0.5">
                  都心投資は1〜6年で即効し、子育て・健康予防は5〜15年後に効いてきます。
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                3
              </span>
              <div>
                <div className="font-bold text-slate-900">5つの公約ミッション達成で Sランク市長へ</div>
                <div className="text-slate-600 mt-0.5">
                  公約を達成するとボーナス基金が獲得できます！
                </div>
              </div>
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition cursor-pointer"
          >
            市長に就任して始める
          </button>
        </div>
      </dialog>

      {/* Policy Event Decision Modal */}
      <dialog
        ref={eventDialogRef}
        aria-labelledby="event-title"
        className="m-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl max-w-lg w-[calc(100%-2rem)] backdrop:bg-slate-900/55"
      >
        {pendingEvent && (
          <div className="p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700 mb-1">
              <Sparkles className="w-4 h-4" />
              <span>{pendingEvent.year}年度 緊急政策イベント</span>
            </div>
            <h2 id="event-title" className="text-base font-bold text-slate-900 mb-2">
              {pendingEvent.title}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              {pendingEvent.description}
            </p>
            <div className="space-y-2.5">
              {pendingEvent.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => resolveEventChoice(c.id)}
                  className="w-full text-left rounded-xl border border-slate-200 bg-slate-50 hover:border-teal-700 hover:bg-teal-50 p-3 transition cursor-pointer min-h-[44px]"
                >
                  <div className="text-xs font-bold text-slate-900">{c.label}</div>
                  <div className="text-[11px] text-teal-800 mt-1 font-medium">{c.effectSummary}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </dialog>

      {/* 2050 Ending Mayor Scorecard Modal */}
      <dialog
        ref={endingDialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setEndingDismissed(true);
        }}
        aria-labelledby="ending-title"
        className="m-auto rounded-2xl border-2 border-slate-900 bg-white p-0 shadow-2xl max-w-md w-[calc(100%-2rem)] backdrop:bg-slate-900/60"
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              <Award className="w-4 h-4" />
              2050年度 市政最終評価
            </div>
            <button
              type="button"
              onClick={() => setEndingDismissed(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-4 bg-slate-900 text-white rounded-xl p-4 mb-4">
            <div className="text-center px-3 border-r border-slate-700">
              <div className="text-[10px] text-slate-400">総合ランク</div>
              <div className="font-mono-num text-4xl font-extrabold text-amber-400">{sim.rank}</div>
            </div>
            <div className="flex-1 text-xs space-y-1">
              <div id="ending-title" className="font-bold text-sm">
                {sim.rank === 'S'
                  ? '歴史的名市長！持続可能な未来都市を実現'
                  : sim.rank === 'A'
                  ? '優秀な市政運営！次世代へ強固な基盤を継承'
                  : sim.rank === 'B'
                  ? '堅実な市政運営。さらなる長期投資に余地あり'
                  : '財政・人口減少の課題が残りました'}
              </div>
              <div className="text-teal-300 font-mono-num">
                最終市民支持率: {sim.approval}% ／ 達成公約: {sim.completedMissions.length}/{MISSIONS.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs mb-4">
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500">2050年 総人口（基準比）</div>
              <div className="font-mono-num font-bold text-slate-900">
                {sim.pop.toLocaleString()}人
              </div>
              <div className={`font-mono-num text-[11px] ${popDiff >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                {popDiff >= 0 ? '+' : ''}{popDiff.toLocaleString()}人
              </div>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="text-[10px] text-slate-500">出生率 / 健康寿命</div>
              <div className="font-mono-num font-bold text-slate-900">
                {sim.tfr.toFixed(2)} / {sim.hle.toFixed(1)}歳
              </div>
              <div className="text-[11px] text-slate-600">基金残高 {sim.reserve.toFixed(0)}億円</div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEndingDismissed(true)}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              データを確認する
            </button>
            <button
              type="button"
              onClick={resetSimulation}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              2026年から再挑戦
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
};
