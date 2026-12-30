import React, { useState } from 'react';
import { BarChart3, Building2, Map as MapIcon, Play, Sliders, X } from 'lucide-react';
import { CausalMapPanel, TrajectoryChart } from './components/AnalysisPanel';
import { BudgetPanel } from './components/BudgetPanel';
import { HeaderKpiBar } from './components/HeaderKpiBar';
import { Modals } from './components/Modals';
import { SakaiMap } from './components/SakaiMap';
import { HistoryPanel, WardsPanel } from './components/WardsPanel';
import { TIMELINE } from './data/wardsData';
import { useSimulationStore, type MobileTab, type RightPaneTab, type SheetSnap } from './store/useSimulationStore';

const RIGHT_TABS: { id: RightPaneTab; label: string }[] = [
  { id: 'causal', label: '因果マップ' },
  { id: 'trajectory', label: '2050推移' },
  { id: 'wards', label: '7区・校区' },
  { id: 'history', label: '履歴' },
];

const MOBILE_TABS: { id: MobileTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'map', label: '地図', icon: MapIcon },
  { id: 'budget', label: '予算', icon: Sliders },
  { id: 'analysis', label: '因果・KPI', icon: BarChart3 },
  { id: 'wards', label: '7区', icon: Building2 },
];

export function App() {
  const {
    sim,
    selectedWardId,
    mobileTab,
    rightTab,
    sheetSnap,
    setMobileTab,
    setRightTab,
    setSheetSnap,
    advanceStep,
  } = useSimulationStore();

  const [tabletDrawer, setTabletDrawer] = useState<'none' | 'budget' | 'analysis'>('none');

  const selectedWard = sim.wards.find((w) => w.id === selectedWardId);
  const isEnd = sim.stepIdx >= TIMELINE.length - 1;
  const nextDt = isEnd ? 0 : TIMELINE[sim.stepIdx + 1] - sim.year;

  const cycleSheetSnap = () => {
    const order: SheetSnap[] = ['peek', 'half', 'full'];
    const next = order[(order.indexOf(sheetSnap) + 1) % order.length];
    setSheetSnap(next);
  };

  const sheetHeightClass =
    mobileTab === 'map' && sheetSnap === 'peek'
      ? 'h-[16vh]'
      : sheetSnap === 'peek'
      ? 'h-[16vh]'
      : sheetSnap === 'half'
      ? 'h-[50vh]'
      : 'h-[86vh]';

  return (
    <div className="flex flex-col h-[100dvh] w-screen overflow-hidden bg-slate-50 text-slate-900">
      <HeaderKpiBar />

      {/* Main 3-Pane Workspace (Desktop) / Responsive Map + Drawers (Tablet & Mobile) */}
      <main className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Desktop Left Pane: Budget Controls (>= 1024px) */}
        <aside
          aria-label="予算配分パネル"
          className="hidden lg:block w-[340px] xl:w-[360px] shrink-0 bg-white border-r border-slate-200 overflow-y-auto"
        >
          <BudgetPanel />
        </aside>

        {/* Center Pane: Interactive 3D / 92-District Map */}
        <section aria-label="堺市地図ビュー" className="flex-1 relative min-w-0 h-full">
          <SakaiMap />

          {/* Tablet Drawer Triggers (640px - 1023px) */}
          <div className="hidden sm:flex lg:hidden absolute bottom-4 right-3 z-20 gap-2">
            <button
              type="button"
              onClick={() => setTabletDrawer(tabletDrawer === 'budget' ? 'none' : 'budget')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-lg cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-teal-700" />
              予算配分
            </button>
            <button
              type="button"
              onClick={() => setTabletDrawer(tabletDrawer === 'analysis' ? 'none' : 'analysis')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-lg cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-blue-700" />
              因果・2050分析
            </button>
          </div>
        </section>

        {/* Desktop Right Pane: Causal Map, 2050 Trajectory, Wards, History (>= 1024px) */}
        <aside
          aria-label="分析・統計パネル"
          className="hidden lg:flex flex-col w-[350px] xl:w-[380px] shrink-0 bg-white border-l border-slate-200 min-h-0"
        >
          <div className="flex border-b border-slate-200 px-2 pt-2 gap-1 shrink-0" role="tablist">
            {RIGHT_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={rightTab === t.id}
                onClick={() => setRightTab(t.id)}
                className={`flex-1 py-2 text-xs font-bold rounded-t-lg border-b-2 transition cursor-pointer ${
                  rightTab === t.id
                    ? 'border-teal-700 text-teal-800 bg-teal-50/40'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {rightTab === 'causal' && <CausalMapPanel />}
            {rightTab === 'trajectory' && <TrajectoryChart />}
            {rightTab === 'wards' && <WardsPanel />}
            {rightTab === 'history' && <HistoryPanel />}
          </div>
        </aside>

        {/* Tablet Slide-Over Drawer (640px - 1023px) */}
        {tabletDrawer !== 'none' && (
          <div className="hidden sm:flex lg:hidden fixed inset-y-0 right-0 top-[57px] z-30 w-96 bg-white border-l border-slate-200 shadow-2xl flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800">
                {tabletDrawer === 'budget' ? '予算配分・重点戦略' : '因果マップ・2050推移・7区'}
              </span>
              <button
                type="button"
                onClick={() => setTabletDrawer('none')}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="パネルを閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {tabletDrawer === 'budget' ? (
                <BudgetPanel />
              ) : (
                <div className="p-4 space-y-6">
                  <TrajectoryChart />
                  <CausalMapPanel />
                  <WardsPanel />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile 3-Stage Bottom Sheet (<= 639px) */}
        <section
          aria-label="モバイル操作シート"
          className={`sm:hidden fixed inset-x-0 bottom-[56px] z-20 bg-white rounded-t-2xl border-t border-slate-200 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] flex flex-col transition-[height] duration-200 ease-out safe-pb ${sheetHeightClass}`}
        >
          {/* Sheet Drag / Snap Handle + Always-Accessible Primary CTA */}
          <div className="w-full px-3 py-2 flex items-center justify-between gap-2 border-b border-slate-100 shrink-0">
            <button
              type="button"
              onClick={cycleSheetSnap}
              className="flex-1 flex flex-col items-start text-left cursor-pointer min-h-[40px] justify-center"
              aria-label="シートの高さを切り替え（小・中・全画面）"
            >
              <span className="w-8 h-1 rounded-full bg-slate-300 mb-1 self-center" />
              <div className="flex items-center gap-2 w-full">
                <span className="text-xs font-bold text-slate-800 truncate">
                  {mobileTab === 'map'
                    ? selectedWard
                      ? `${selectedWard.name}（${selectedWard.pop.toLocaleString()}人）`
                      : '堺市 7区・92校区'
                    : mobileTab === 'budget'
                    ? '予算配分・プリセット'
                    : mobileTab === 'analysis'
                    ? '因果マップ・2050推移'
                    : '全7区 統計一覧'}
                </span>
                <span className="text-[10px] text-teal-700 font-semibold shrink-0">
                  {sheetSnap === 'peek' ? '広げる▲' : sheetSnap === 'half' ? '全画面▲' : 'たたむ▼'}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={advanceStep}
              disabled={isEnd}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-45 shrink-0 min-h-[40px]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isEnd ? '2050到達' : `次期 (+${nextDt}年)`}
            </button>
          </div>

          {/* Sheet Scrollable Content */}
          <div className="flex-1 overflow-y-auto sheet-scroll">
            {mobileTab === 'map' && (
              <div className="p-4 text-xs text-slate-600 space-y-2">
                {selectedWard ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-slate-50 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-500">推計人口</div>
                      <div className="font-mono-num font-bold text-slate-900">
                        {selectedWard.pop.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-500">民間投資</div>
                      <div className="font-mono-num font-bold text-blue-700">
                        {selectedWard.priv.toFixed(1)}億
                      </div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-500">高齢化率</div>
                      <div className="font-mono-num font-bold text-slate-900">
                        {selectedWard.ground.agingRate}%
                      </div>
                    </div>
                  </div>
                ) : (
                  <p>
                    地図上の区または92小学校区をタップすると詳細が表示されます。下のタブから「予算」や「因果・KPI」へ移動できます。
                  </p>
                )}
              </div>
            )}
            {mobileTab === 'budget' && <BudgetPanel />}
            {mobileTab === 'analysis' && (
              <div className="p-4 space-y-6">
                <TrajectoryChart />
                <CausalMapPanel />
                <HistoryPanel />
              </div>
            )}
            {mobileTab === 'wards' && (
              <div className="p-4">
                <WardsPanel />
              </div>
            )}
          </div>
        </section>

        {/* Mobile Fixed Bottom 4-Tab Navigation (<= 639px) */}
        <nav
          aria-label="モバイルメインナビゲーション"
          className="sm:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-slate-200 flex items-stretch safe-pb"
        >
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`flex-1 min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
                  active ? 'text-teal-700 bg-teal-50/50' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </main>

      {/* Desktop Attribution Footer */}
      <footer className="hidden sm:flex items-center justify-between px-4 py-1.5 bg-slate-100 border-t border-slate-200 text-[10.5px] text-slate-500 shrink-0">
        <span>
          出典：堺市推計人口（2026年12月）・令和8年度当初予算・基本計画2030・堺市小学校区別年齢別人口統計（CC BY 4.0）・e-Stat・国土地理院タイル・PLATEAU（CC BY 4.0互換）を加工して作成
        </span>
        <span className="font-mono-num">MIT License</span>
      </footer>

      <Modals />
    </div>
  );
}

export default App;
