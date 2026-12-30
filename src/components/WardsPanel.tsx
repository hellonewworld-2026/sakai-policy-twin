import React from 'react';
import { ExternalLink, History, MapPin, Navigation } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export const WardsPanel: React.FC = () => {
  const { sim, selectedWardId, selectWard, setMobileTab } = useSimulationStore();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-800">
          全7区 動態・校区統計サマリー（{sim.year}年度）
        </h3>
        <span className="text-[10px] text-slate-500">計92小学校区データ統合</span>
      </div>

      <div className="space-y-2">
        {sim.wards.map((w) => {
          const popPct = ((w.pop - w.initPop) / w.initPop) * 100;
          const isSelected = selectedWardId === w.id;
          return (
            <div
              key={w.id}
              className={`rounded-xl border p-3 transition ${
                isSelected
                  ? 'border-teal-700 bg-teal-50/50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{w.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                    {w.ground.schoolCount}校区
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      selectWard(w.id);
                      setMobileTab('map');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline cursor-pointer min-h-[32px]"
                  >
                    <Navigation className="w-3 h-3" />
                    地図で表示
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">推計人口</div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {w.pop.toLocaleString()}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] ${
                      popPct >= 0 ? 'text-teal-700' : 'text-rose-600'
                    }`}
                  >
                    {popPct >= 0 ? '+' : ''}
                    {popPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">民間投資 / 出生</div>
                  <div className="font-mono-num font-bold text-blue-700">{w.priv.toFixed(1)}億</div>
                  <div className="font-mono-num text-[10px] text-slate-600">TFR {w.tfr.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">高齢化 / 年少率</div>
                  <div className="font-mono-num font-bold text-slate-800">
                    {w.ground.agingRate}% / {w.ground.childRate}%
                  </div>
                  <div className="text-[10px] text-slate-500">
                    鉄道通勤 {w.ground.commuteRailRatio}%
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-500">
                <span>
                  保育{w.ground.childcareCount}・医療{w.ground.medTotal}・介護{w.ground.kaigoCount}・避難所{w.ground.shelterCount}
                </span>
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${w.lat},${w.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-blue-700 hover:underline font-medium"
                >
                  <MapPin className="w-3 h-3" />
                  現地
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HistoryPanel: React.FC = () => {
  const { sim } = useSimulationStore();
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2">
          <History className="w-3.5 h-3.5 text-teal-700" />
          政策イベント判断履歴
        </h3>
        {sim.eventLog.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
            「次期へ進む」で2028年・2031年・2038年に到達すると政策イベントが発生し、ここに判断履歴が記録されます。
          </p>
        ) : (
          <ul className="space-y-2">
            {sim.eventLog.map((item, i) => (
              <li key={i} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                <div className="font-mono-num font-bold text-teal-700">{item.year}年度</div>
                <div className="font-bold text-slate-900 mt-0.5">{item.title}</div>
                <div className="text-slate-600 mt-0.5">選択: {item.choiceLabel}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-xs font-bold text-slate-800 mb-2">期別KPIスナップショット</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-[11px] text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-1.5 px-2">年度</th>
                <th className="py-1.5 px-2">人口</th>
                <th className="py-1.5 px-2">出生</th>
                <th className="py-1.5 px-2">基金</th>
              </tr>
            </thead>
            <tbody>
              {sim.history.map((h) => (
                <tr key={h.year} className="border-b border-slate-100 last:border-none">
                  <td className="py-1.5 px-2 font-mono-num font-bold">{h.year}</td>
                  <td className="py-1.5 px-2 font-mono-num">{h.pop.toLocaleString()}</td>
                  <td className="py-1.5 px-2 font-mono-num">{h.tfr.toFixed(2)}</td>
                  <td className="py-1.5 px-2 font-mono-num">{h.reserve.toFixed(0)}億</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
