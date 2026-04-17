import React from 'react';
import { TrendingUp, TrendingDown, Clock, AlertCircle } from 'lucide-react';
import { differenceInMinutes } from 'date-fns';

export default function PositionsPanel({ settings, trades }) {
  const open = (trades || []).filter(t => t.status === 'open');
  const filtered = settings?.account_id ? open.filter(t => t.account_id === settings.account_id) : open;
  const totalUnrealized = filtered.reduce((s, t) => s + (t.unrealized_pnl || 0), 0);

  if (filtered.length === 0) return (
    <div className="flex flex-col items-center justify-center h-full min-h-[60px] gap-1">
      <AlertCircle className="w-4 h-4 text-slate-800" />
      <p className="text-[10px] text-slate-800">No open positions.</p>
    </div>
  );

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Aggregate unrealized */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[8px] text-slate-700 uppercase tracking-widest">{filtered.length} Position{filtered.length > 1 ? 's' : ''}</span>
        <span className={`text-[10px] font-mono font-semibold ${totalUnrealized >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {totalUnrealized >= 0 ? '+' : ''}${totalUnrealized.toFixed(2)} unrealized
        </span>
      </div>

      <div className="space-y-1.5 overflow-y-auto flex-1">
        {filtered.map(t => {
          const upnl = t.unrealized_pnl || 0;
          const durationMin = t.entry_date
            ? differenceInMinutes(new Date(), new Date(t.entry_date)) : 0;

          return (
            <div key={t.id} className={`px-2.5 py-2 border rounded-sm ${upnl >= 0 ? 'border-emerald-900/30 bg-emerald-950/10' : 'border-rose-900/30 bg-rose-950/10'}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  {t.direction === 'Long'
                    ? <TrendingUp className="w-3 h-3 text-emerald-500" />
                    : <TrendingDown className="w-3 h-3 text-rose-500" />}
                  <span className="text-[10px] font-mono text-white font-bold">{t.symbol}</span>
                  <span className={`text-[8px] px-1 py-0.5 rounded-sm ${t.direction === 'Long' ? 'bg-emerald-950/50 text-emerald-500' : 'bg-rose-950/50 text-rose-500'}`}>
                    {t.direction}
                  </span>
                </div>
                <span className={`text-[10px] font-mono font-bold ${upnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {upnl >= 0 ? '+' : ''}${upnl.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[9px] text-slate-700 font-mono">
                <span>Entry: {t.entry_price}</span>
                {t.stop_loss && <span>SL: {t.stop_loss}</span>}
                {t.take_profit && <span>TP: {t.take_profit}</span>}
                {durationMin > 0 && (
                  <span className="flex items-center gap-0.5 ml-auto">
                    <Clock className="w-2 h-2" />{durationMin < 60 ? `${durationMin}m` : `${Math.round(durationMin / 60)}h`}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}