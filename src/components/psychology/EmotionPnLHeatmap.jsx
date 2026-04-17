import React from 'react';
import { computeEmotionHeatmap } from './psychologyEngine';

const CELL_COLOR = (value, isWr) => {
  if (value === null) return 'bg-slate-900/40 text-slate-700';
  if (isWr) {
    if (value >= 60) return 'bg-emerald-950/60 text-emerald-400';
    if (value >= 40) return 'bg-amber-950/40 text-amber-400';
    return 'bg-rose-950/40 text-rose-400';
  }
  if (value > 0) return 'bg-emerald-950/40 text-emerald-400';
  if (value < 0) return 'bg-rose-950/40 text-rose-400';
  return 'bg-slate-900/40 text-slate-500';
};

const EMOTION_EMOJI = { calm: '😌', focused: '🎯', confident: '💪', anxious: '😰', fomo: '🔥', frustrated: '😤', fearful: '😨', excited: '⚡', tired: '😴', unlogged: '❓' };

export default function EmotionPnLHeatmap({ trades, logs }) {
  const data = computeEmotionHeatmap(trades, logs);

  if (data.length === 0) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700 mb-1">Need 5 linked emotion logs to compute heatmap</div>
      <div className="text-[9px] text-slate-800">Use "Check-in" before each trade to unlock this panel.</div>
    </div>
  );

  const cols = [
    { key: 'winRate', label: 'Win Rate', fmt: v => v !== null ? `${v}%` : '—', isWr: true },
    { key: 'avgPnl', label: 'Avg P&L', fmt: v => v !== null ? `$${v.toFixed(0)}` : '—', isWr: false },
    { key: 'avgRR', label: 'Avg R:R', fmt: v => v || '—', isWr: false },
    { key: 'trades', label: 'Trades', fmt: v => v, isWr: false },
  ];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-blue-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Emotion → P&L Heatmap</h2>
      </div>
      <div className="bg-[#080c12] border border-slate-800/60 rounded-sm overflow-hidden">
        {/* Header */}
        <div className="grid border-b border-slate-800/60" style={{ gridTemplateColumns: '1fr repeat(4, 1fr)' }}>
          <div className="px-3 py-2 text-[8px] text-slate-700 uppercase tracking-widest">Emotion</div>
          {cols.map(c => (
            <div key={c.key} className="px-2 py-2 text-[8px] text-slate-700 uppercase tracking-widest text-center">{c.label}</div>
          ))}
        </div>
        {data.map((row, i) => (
          <div key={row.emotion} className={`grid border-b border-slate-800/40 hover:bg-slate-800/20 transition-colors ${i === data.length - 1 ? 'border-0' : ''}`}
            style={{ gridTemplateColumns: '1fr repeat(4, 1fr)' }}>
            <div className="px-3 py-2.5 flex items-center gap-2">
              <span className="text-sm">{EMOTION_EMOJI[row.emotion] || '•'}</span>
              <span className="text-[10px] text-slate-300 capitalize">{row.emotion}</span>
            </div>
            {cols.map(c => {
              const val = row[c.key];
              const cellClass = c.key === 'trades' ? 'text-slate-400' : CELL_COLOR(val, c.isWr);
              return (
                <div key={c.key} className={`px-2 py-2.5 text-center text-[10px] font-mono font-bold ${cellClass}`}>
                  {c.fmt(val)}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}