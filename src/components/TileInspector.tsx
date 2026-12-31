import React from 'react';
import { ExternalLink, MapPin, ShieldAlert } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export const TileInspector: React.FC = () => {
  const { grid, selectedTileCoord, sim } = useSimulationStore();
  const tile = selectedTileCoord ? grid[selectedTileCoord.y]?.[selectedTileCoord.x] : null;
  const ward = tile ? sim.wards.find((w) => w.id === tile.wardId) : null;

  if (!tile || !ward) {
    return (
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
        マップ上の区画（道路・鉄道・公共施設・住宅・商業など）をクリックすると、区画属性と所属区の92小学校区統計・現地ストリートビューリンクが表示されます。
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
              {tile.wardName} · {tile.districtName} ({tile.x}, {tile.y})
            </span>
            <h3 className="text-sm font-bold text-slate-900 mt-1">{tile.label}</h3>
          </div>
          {tile.protected && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
              <ShieldAlert className="w-3 h-3" />
              保全/基盤
            </span>
          )}
        </div>

        <p className="text-xs text-slate-600 mt-2 leading-relaxed">{tile.desc}</p>

        <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
            <div className="text-[10px] text-slate-500">区画付加価値</div>
            <div className="font-mono-num font-bold text-teal-700">{tile.val} pt</div>
          </div>
          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
            <div className="text-[10px] text-slate-500">交通・回遊</div>
            <div className="font-mono-num font-bold text-blue-700">{tile.walk} pt</div>
          </div>
          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
            <div className="text-[10px] text-slate-500">高齢化リスク</div>
            <div className="font-mono-num font-bold text-rose-700">{tile.aging}%</div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
          <a
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${tile.lat},${tile.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white py-2 px-3 text-xs font-bold transition"
          >
            <MapPin className="w-3.5 h-3.5" />
            ストリートビューで現地確認
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Ward Grounded School-District Statistics */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <h4 className="text-xs font-bold text-slate-800 mb-2">
          {ward.name} 校区統計データ（{ward.ground.schoolCount}小学校区集計）
        </h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-white rounded-lg p-2 border border-slate-200">
            <div className="text-[10px] text-slate-500">当期推計人口</div>
            <div className="font-mono-num font-bold text-slate-900">{ward.pop.toLocaleString()}人</div>
          </div>
          <div className="bg-white rounded-lg p-2 border border-slate-200">
            <div className="text-[10px] text-slate-500">高齢化率 / 年少率</div>
            <div className="font-mono-num font-bold text-slate-900">
              {ward.ground.agingRate}% / {ward.ground.childRate}%
            </div>
          </div>
          <div className="bg-white rounded-lg p-2 border border-slate-200">
            <div className="text-[10px] text-slate-500">保育・医療施設</div>
            <div className="font-mono-num font-bold text-slate-900">
              保育{ward.ground.childcareCount} / 医療{ward.ground.medTotal}
            </div>
          </div>
          <div className="bg-white rounded-lg p-2 border border-slate-200">
            <div className="text-[10px] text-slate-500">介護・避難所</div>
            <div className="font-mono-num font-bold text-slate-900">
              介護{ward.ground.kaigoCount} / 避難{ward.ground.shelterCount}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
