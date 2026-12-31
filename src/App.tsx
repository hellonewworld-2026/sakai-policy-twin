import React, { useState } from 'react';
import { BarChart3, Building2, Map as MapIcon, Sliders, Play, X } from 'lucide-react';
import { CausalMapPanel, TrajectoryChart } from './components/AnalysisPanel';
import { BudgetPanel } from './components/BudgetPanel';
import { HeaderKpiBar } from './components/HeaderKpiBar';
import { Modals } from './components/Modals';
import { SakaiThreeMap } from './components/SakaiThreeMap';
import { TileInspector } from './components/TileInspector';
import { HistoryPanel, WardsPanel } from './components/WardsPanel';
import { BUILD_TOOLS } from './engine/cityGrid';
import { TIMELINE } from './data/wardsData';
import { useSimulationStore, type MobileTab, type RightPaneTab } from './store/useSimulationStore';

const RIGHT_TABS: { id: RightPaneTab; label: string }[] = [
  { id: 'inspect', label: '区画・現地' },
  { id: 'causal', label: '公約・因果' },
  { id: 'trajectory', label: '2050推移' },
  { id: 'wards', label: '7区' },
];

const MOBILE_TABS: { id: MobileTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'map', label: 'マップ', icon: MapIcon },
  { id: 'budget', label: '予算', icon: Sliders },
  { id: 'analysis', label: '公約・KPI', icon: BarChart3 },
  { id: 'wards', label: '7区・調査', icon: Building2 },
];

export function App() {
  const {
    sim,
    selectedWardId,
    mobileTab,
    rightTab,
    setMobileTab,
    setRightTab,
    advanceStep,
  } = useSimulationStore();

  const [tabletDrawer, setTabletDrawer] = useState<'none' | 'budget' | 'analysis'>('none');

  const selectedWard = sim.wards.find((w) => w.id === selectedWardId);
  const isEnd = sim.stepIdx >= TIMELINE.length - 1;
  const nextDt = isEnd ? 0 : TIMELINE[sim.stepIdx + 1] - sim.year;

  return (
    <div className="flex flex-col h-[100dvh] w-screen overflow-hidden bg-slate-950 text-slate-900">
      <HeaderKpiBar />

      {/* Main 3-Pane Workspace (Desktop) / Responsive Map + Drawers (Tablet & Mobile) */}
      <main className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Desktop Left Pane: Build Tools & Budget Controls (>= 1024px) */}
        <aside
          aria-label="建設・予算配分パネル"
          className="hidden lg:block w-[340px] xl:w-[360px] shrink-0 bg-white border-r border-slate-200 overflow-y-auto"
        >
          <BudgetPanel />
        </aside>

        {/* Center Pane: 100% Sakai-Only Three.js 3D City Simulator */}
        <section aria-label="堺市 3D都市シミュレータービュー" className="flex-1 relative min-w-0 h-full">
          <SakaiThreeMap />

          {/* Tablet Drawer Triggers (640px - 1023px) */}
          <div className="hidden sm:flex lg:hidden absolute bottom-4 right-3 z-20 gap-2">
            <button
              type="button"
              onClick={() => setTabletDrawer(tabletDrawer === 'budget' ? 'none' : 'budget')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-lg cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-teal-700" />
              建設・予算
            </button>
            <button
              type="button"
              onClick={() => setTabletDrawer(tabletDrawer === 'analysis' ? 'none' : 'analysis')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-lg cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-blue-700" />
              調査・2050分析
            </button>
          </div>
        </section>

        {/* Desktop Right Pane: Inspector, Missions/Causal, 2050 Trajectory, Wards (>= 1024px) */}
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
            {rightTab === 'inspect' && <TileInspector />}
            {rightTab === 'causal' && <CausalMapPanel />}
            {rightTab === 'trajectory' && (
              <div className="space-y-6">
                <TrajectoryChart />
                <HistoryPanel />
              </div>
            )}
            {rightTab === 'wards' && <WardsPanel />}
          </div>
        </aside>

        {/* Tablet Slide-Over Drawer (640px - 1023px) */}
        {tabletDrawer !== 'none' && (
          <div className="hidden sm:flex lg:hidden fixed inset-y-0 right-0 top-[57px] z-30 w-96 bg-white border-l border-slate-200 shadow-2xl flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-800">
                {tabletDrawer === 'budget' ? '建設ツール・予算配分' : '区画調査・2050推移・7区'}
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
                  <TileInspector />
                  <TrajectoryChart />
                  <CausalMapPanel />
                  <WardsPanel />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Map Floating Game Dock (when mobileTab === 'map') */}
        {mobileTab === 'map' && (
          <div className="sm:hidden fixed inset-x-2.5 bottom-[64px] z-20 flex flex-col gap-1.5 pointer-events-none">
            {selectedWard ? (
              <div className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-xl border-2 border-slate-900 shadow-lg p-2 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">
                    {selectedWard.name}（{selectedWard.ground.schoolCount}校区）
                  </span>
                  <button
                    type="button"
                    onClick={() => useSimulationStore.getState().selectWard(null)}
                    className="px-1.5 py-0.5 text-slate-500 font-bold"
                    aria-label="区の選択を解除"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="bg-slate-50 rounded p-1">
                    <div className="text-[10px] text-slate-500">人口</div>
                    <div className="font-mono-num font-bold">{(selectedWard.pop / 10000).toFixed(1)}万</div>
                  </div>
                  <div className="bg-slate-50 rounded p-1">
                    <div className="text-[10px] text-slate-500">民間投資</div>
                    <div className="font-mono-num font-bold text-blue-700">{selectedWard.priv.toFixed(0)}億</div>
                  </div>
                  <div className="bg-slate-50 rounded p-1">
                    <div className="text-[10px] text-slate-500">高齢化</div>
                    <div className="font-mono-num font-bold">{selectedWard.ground.agingRate}%</div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Non-overlapping Horizontal Build Tool Bar */}
            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto py-0.5">
              {BUILD_TOOLS.map((tool) => {
                const active = useSimulationStore.getState().activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => useSimulationStore.getState().setActiveTool(tool.id)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold shadow border transition ${
                      active
                        ? 'bg-teal-600 border-teal-400 text-white'
                        : 'bg-slate-900/90 border-slate-700 text-slate-200'
                    }`}
                  >
                    <span>{tool.icon}</span>
                    <span>{tool.shortName}</span>
                    {tool.cost > 0 && <span className="text-[10px] text-amber-300">{tool.cost}億</span>}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/95 backdrop-blur-md text-white rounded-xl shadow-xl px-3 py-2 border border-slate-700">
              <div className="flex-1 min-w-0">
                <div className="text-[10px] text-amber-400 font-bold">市政ニュース</div>
                <div className="text-[11px] truncate text-slate-100">{sim.ticker[0]}</div>
              </div>
              <button
                type="button"
                onClick={advanceStep}
                disabled={isEnd}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3.5 py-2.5 text-xs font-bold text-white shadow hover:bg-teal-500 disabled:opacity-45 shrink-0 min-h-[44px]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isEnd ? '2050到達' : `次期 (+${nextDt}年)`}
              </button>
            </div>
          </div>
        )}

        {/* Mobile Full-Content Drawer (when mobileTab !== 'map') */}
        {mobileTab !== 'map' && (
          <section
            aria-label="モバイル操作パネル"
            className="sm:hidden fixed inset-x-0 bottom-[56px] z-20 h-[76dvh] bg-white rounded-t-2xl border-t border-slate-200 shadow-[0_-8px_30px_rgba(15,23,42,0.18)] flex flex-col safe-pb"
          >
            <div className="w-full px-4 py-2.5 flex items-center justify-between gap-2 border-b border-slate-200 shrink-0 bg-slate-50 rounded-t-2xl">
              <span className="text-sm font-bold text-slate-900">
                {mobileTab === 'budget'
                  ? '予算配分・特別事業'
                  : mobileTab === 'analysis'
                  ? '公約・因果・2050推移'
                  : '区画調査・全7区統計'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={advanceStep}
                  disabled={isEnd}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45 min-h-[36px]"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {isEnd ? '2050到達' : `次期 (+${nextDt}年)`}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('map')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 min-h-[36px]"
                >
                  <X className="w-3.5 h-3.5" />
                  地図
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto sheet-scroll">
              {mobileTab === 'budget' && <BudgetPanel />}
              {mobileTab === 'analysis' && (
                <div className="p-4 space-y-6">
                  <TrajectoryChart />
                  <CausalMapPanel />
                  <HistoryPanel />
                </div>
              )}
              {mobileTab === 'wards' && (
                <div className="p-4 space-y-5">
                  <TileInspector />
                  <WardsPanel />
                </div>
              )}
            </div>
          </section>
        )}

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
          出典：堺市推計人口（2026年12月）・令和8年度当初予算・基本計画2030・堺市小学校区別年齢別人口統計（CC BY 4.0）・e-Stat を加工して作成
        </span>
        <span className="font-mono-num">MIT License</span>
      </footer>

      <Modals />
    </div>
  );
}

export default App;
