import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { Zap, RefreshCw, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

async function fetchInsight(trades) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length < 5) return null;

  const bySession = {};
  const bySymbol = {};
  closed.forEach(t => {
    if (t.session) { bySession[t.session] = bySession[t.session] || { wins: 0, total: 0 }; bySession[t.session].total++; if ((t.pnl || 0) > 0) bySession[t.session].wins++; }
    if (t.symbol) { bySymbol[t.symbol] = bySymbol[t.symbol] || { wins: 0, total: 0, pnl: 0 }; bySymbol[t.symbol].total++; bySymbol[t.symbol].pnl += (t.pnl || 0); if ((t.pnl || 0) > 0) bySymbol[t.symbol].wins++; }
  });

  const res = await InvokeLLM({
    prompt: `You are an elite trading performance coach. Write a concise, personalized trader insight (2–3 sentences) in second person ("You").
Be specific, data-driven, actionable. Don't use generic phrases.

TRADER DATA:
- Closed trades: ${closed.length}
- Win rate: ${Math.round((closed.filter(t => (t.pnl || 0) > 0).length / closed.length) * 100)}%
- Net PnL: $${closed.reduce((s, t) => s + (t.pnl || 0), 0).toFixed(2)}
- Session performance: ${JSON.stringify(bySession)}
- Symbol performance: ${JSON.stringify(bySymbol)}
- Common mistakes: ${closed.map(t => t.mistakes).filter(Boolean).slice(0, 5).join('; ')}

Generate 1 powerful, specific trading insight based on this data.`,
    response_json_schema: {
      type: 'object',
      properties: { insight: { type: 'string' }, headline: { type: 'string' } }
    }
  });
  return res;
}

export default function AIPersonalInsight({ trades }) {
  const closed = (trades || []).filter(t => t.status === 'closed');

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['ai-personal-insight', closed.length],
    queryFn: () => fetchInsight(trades || []),
    staleTime: 1000 * 60 * 30,
    enabled: closed.length >= 5,
  });

  return (
    <div className="p-5 bg-gradient-to-br from-blue-950/20 via-[#080c12] to-slate-950 border border-blue-900/30 rounded-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[9px] text-blue-400 uppercase tracking-widest font-semibold">AI Trader Insight</span>
        </div>
        <button onClick={() => refetch()} disabled={isFetching}
          className="text-slate-700 hover:text-slate-400 transition-colors">
          <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {closed.length < 5 ? (
        <p className="text-[10px] text-slate-700">Log 5+ trades to unlock your AI personal insight.</p>
      ) : isLoading || isFetching ? (
        <div className="flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 text-slate-600 animate-spin" />
          <span className="text-[10px] text-slate-700">Analyzing your trading patterns…</span>
        </div>
      ) : data ? (
        <div>
          {data.headline && <div className="text-[11px] font-semibold text-white mb-1.5">{data.headline}</div>}
          <p className="text-xs text-slate-400 leading-relaxed">{data.insight}</p>
        </div>
      ) : (
        <p className="text-[10px] text-slate-700">No insight generated. <button onClick={() => refetch()} className="underline">Retry</button></p>
      )}
    </div>
  );
}