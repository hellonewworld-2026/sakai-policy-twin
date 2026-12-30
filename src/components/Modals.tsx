import React, { useEffect, useRef } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export const Modals: React.FC = () => {
  const { pendingEvent, resolveEventChoice, showGuide, setShowGuide } = useSimulationStore();
  const guideDialogRef = useRef<HTMLDialogElement | null>(null);
  const eventDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dlg = guideDialogRef.current;
    if (!dlg) return;
    if (showGuide && !dlg.open) {
      dlg.showModal();
    } else if (!showGuide && dlg.open) {
      dlg.close();
    }
  }, [showGuide]);

  useEffect(() => {
    const dlg = eventDialogRef.current;
    if (!dlg) return;
    if (pendingEvent && !dlg.open) {
      dlg.showModal();
    } else if (!pendingEvent && dlg.open) {
      dlg.close();
    }
  }, [pendingEvent]);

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
                3ステップガイド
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
            堺市の公式推計人口（798,089人）・令和8年度予算・92小学校区統計データをもとに、2050年までの政策トレードオフを体感できます。
          </p>

          <ol className="space-y-3 text-xs mb-5">
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                1
              </span>
              <div>
                <div className="font-bold text-slate-900">予算と重点エリアを配分</div>
                <div className="text-slate-600 mt-0.5">
                  5分野スライダーや1タッププリセットで、毎年の裁量予算枠内の配分を決めます。
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                2
              </span>
              <div>
                <div className="font-bold text-slate-900">「次期へ進む」で時間を進める</div>
                <div className="text-slate-600 mt-0.5">
                  都心投資は1〜6年で即効し、子育て・健康予防は5〜15年後に大きな財政効果を生みます。
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white font-bold shrink-0">
                3
              </span>
              <div>
                <div className="font-bold text-slate-900">7区・92小学校区と2050年を比較</div>
                <div className="text-slate-600 mt-0.5">
                  地図で区や小学校区をタップし、現状維持（Do Nothing）との差を確認しましょう。
                </div>
              </div>
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition cursor-pointer"
          >
            シミュレーションを始める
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
              <span>{pendingEvent.year}年度 政策イベント発生</span>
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
    </>
  );
};
