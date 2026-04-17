import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { ChevronDown, ChevronUp, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { computePerformance, computeBehavioral } from '../../utils/analyticsEngine';

const PRIORITY_STYLE = {
  critical: { border: 'border-rose-900/50', bg: 'bg-rose-950/15', label: 'text-rose-400' },
  high:     { border: 'border-amber-900/40', bg: 'bg-amber-950/10', label: 'text-amber-400' },
  medium:   { border: 'border-blue-900/30', bg: 'bg-blue-950/10', label: 'text-blue-400' },
};

async function fetchInsights(trades) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length < 3) return { insights: [] };

  const perf = computePerformance(closed);
  const behavioral = computeBehavioral(trades);

  return InvokeLLM({
    prompt: `You are an institutional trading coach. Analyze this trader's data and generate EXACTLY 4 unique, data-driven insights.

TRADER METRICS:
- Total trades: ${perf.totalTrades}
- Win rate: ${perf.winRate.toFixed(1)}%
- Net P&L: $${perf.totalPnL.toFixed(2)}
- Profit Factor: ${perf.profitFactor.toFixed(2)}
- Expectancy: $${perf.expectancy.toFixed(2)}/trade
- Avg Win: $${perf.avgWin.toFixed(2)} | Avg Loss: $${perf.avgLoss.toFixed(2)}
- Largest Win: $${perf.largestWin.toFixed(2)} | Largest Loss: $${perf.largestLoss.toFixed(2)}
- Avg Duration: ${perf.avgDurationMin.toFixed(0)} minutes
- Revenge trades detected: ${behavioral.revengeCount}
- Mistake logs: ${behavioral.mistakeCount}
- Top symbols: ${behavioral.topSymbols.join(', ')}
- Session breakdown: ${JSON.stringify(behavioral.bySesssion)}
- Setup breakdown: ${JSON.stringify(behavioral.bySetup)}

RULES:
1. Each insight must include: what happened, why it matters, suggested action
2. Be specific to this trader's actual data — no generic advice
3. Priority must be one of: critical, high, medium
4. Evidence must cite actual numbers from the data above
5. Suggested action must be concrete and actionable`,
    response_json_schema: {
      type: 'object',
      properties: {
        insights: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title:     { type: 'string' },
              what:      { type: 'string' },
              why:       { type: 'string' },
              action:    { type: 'string' },
              evidence:  { type: 'string' },
              priority:  { type: 'string' },
            }
          }
        }
      }
    }
  });
}

function InsightCard({ insight }) {
  const [expanded, setExpanded] = useState(false);
  const s = PRIORITY_STYLE[insight.priority] || PRIORITY_STYLE.medium;

  return (
    <div className={`border rounded-sm ${s.border} ${s.bg} transition-all`}>
      <button className="w-full flex items-start gap-2 p-2.5 text-left" onClick={() => setExpanded(e => !e)}>
        <span className={`text-[8px] font-semibold uppercase tracking-widest mt-0.5 flex-shrink-0 ${s.label}`}>{insight.priority}</span>
        <span className="text-[10px] text-slate-300 font-medium flex-1 leading-snug">{insight.title}</span>
        {expanded ? <ChevronUp className="w-3 h-3 text-slate-700 flex-shrink-0" /> : <ChevronDown className="w-3 h-3 text-slate-700 flex-shrink-0" />}
      </button>
      {expanded && (
        <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-slate-800/40 pt-2">
          <p className="text-[9px] text-slate-400 leading-relaxed"><span className="text-slate-600 uppercase text-[8px]">What: </span>{insight.what}</p>
          <p className="text-[9px] text-slate-400 leading-relaxed"><span className="text-slate-600 uppercase text-[8px]">Why: </span>{insight.why}</p>
          <p className="text-[9px] text-slate-300 leading-relaxed font-medium"><span className="text-blue-500 uppercase text-[8px]">Action: </span>{insight.action}</p>
          {insight.evidence && (
            <p className="text-[8px] text-slate-600 leading-relaxed italic border-t border-slate-800/40 pt-1.5">{insight.evidence}</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AIInsightsPanel({ settings, trades }) {
  const closed = (trades || []).filter(t => t.status === 'closed');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['ai-insights-panel', closed.length],
    queryFn: () => fetchInsights(trades || []),
    staleTime: 1000 * 60 * 15,
    enabled: closed.length >= 3,
  });

  const insights = data?.insights || [];

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[8px] text-slate-700 uppercase tracking-widest">AI-Powered · Based on your trade history</span>
        <button onClick={() => refetch()} disabled={isFetching} className="text-slate-700 hover:text-slate-400 transition-colors">
          <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {closed.length < 3 ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-1 min-h-[80px]">
          <AlertCircle className="w-4 h-4 text-slate-800" />
          <p className="text-[10px] text-slate-700">Log {3 - closed.length} more trade{3 - closed.length > 1 ? 's' : ''} to unlock AI insights.</p>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center flex-1 gap-2 min-h-[80px]">
          <Loader2 className="w-4 h-4 text-slate-700 animate-spin" />
          <p className="text-[10px] text-slate-700">Analyzing your trade history…</p>
        </div>
      ) : insights.length === 0 ? (
        <div className="flex items-center justify-center flex-1 min-h-[80px]">
          <p className="text-[10px] text-slate-700">No insights generated. <button onClick={() => refetch()} className="underline">Retry</button></p>
        </div>
      ) : (
        <div className="space-y-1.5 overflow-y-auto flex-1">
          {insights.map((ins, i) => <InsightCard key={i} insight={ins} />)}
        </div>
      )}
    </div>
  );
}