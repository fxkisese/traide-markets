import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, Loader2, Star, ChevronDown, ChevronUp } from 'lucide-react';

async function detectStrategies(trades) {
  const summary = trades.map(t => ({
    setup: t.setup_type, session: t.session, direction: t.direction,
    pnl: t.pnl, rr: t.rr_ratio, symbol: t.symbol, quality: t.trade_quality,
  }));

  return InvokeLLM({
    prompt: `You are a quantitative trading strategy analyst. Analyze this trader's trade history and identify their core trading strategies.

Trade data (${summary.length} trades):
${JSON.stringify(summary, null, 2)}

Group trades into 3-6 distinct strategy patterns. For each strategy:
1. name: descriptive name
2. trades_count: how many trades match
3. win_rate: percentage
4. avg_rr: average risk/reward
5. best_session: best performing session for this strategy
6. best_symbol: most profitable symbol
7. description: 2 sentences describing the strategy
8. strengths: array of 2-3 strengths
9. weaknesses: array of 2-3 weaknesses
10. formalization_score: 0-100 how well-defined this strategy is
11. playbook_suggestion: specific rule to add to formalize this strategy

Also provide:
- primary_edge: the trader's #1 statistical edge in 1 sentence
- improvement_priority: the highest-value improvement to make`,
    response_json_schema: {
      type: 'object',
      properties: {
        strategies: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              trades_count: { type: 'number' },
              win_rate: { type: 'number' },
              avg_rr: { type: 'number' },
              best_session: { type: 'string' },
              best_symbol: { type: 'string' },
              description: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              weaknesses: { type: 'array', items: { type: 'string' } },
              formalization_score: { type: 'number' },
              playbook_suggestion: { type: 'string' },
            }
          }
        },
        primary_edge: { type: 'string' },
        improvement_priority: { type: 'string' },
      }
    }
  });
}

function StrategyCard({ strategy }) {
  const [expanded, setExpanded] = useState(false);
  const fScore = strategy.formalization_score || 0;
  const scoreColor = fScore >= 70 ? 'bg-emerald-500' : fScore >= 40 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="p-4 bg-[#0d1117] border border-amber-900/30 rounded-sm space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-sm font-semibold text-white">{strategy.name}</span>
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">{strategy.description}</p>
        </div>
        <button onClick={() => setExpanded(e => !e)} className="text-slate-700 hover:text-slate-400 transition-colors">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="text-center">
          <div className={`text-sm font-mono font-bold ${(strategy.win_rate || 0) >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>{strategy.win_rate}%</div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest">Win Rate</div>
        </div>
        <div className="text-center">
          <div className="text-sm font-mono font-bold text-blue-400">{(strategy.avg_rr || 0).toFixed(1)}R</div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest">Avg RR</div>
        </div>
        <div className="text-center">
          <div className="text-sm font-mono font-bold text-slate-300">{strategy.trades_count}</div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest">Trades</div>
        </div>
      </div>

      {/* Formalization score */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[9px] text-slate-600 uppercase tracking-widest">Strategy Definition</span>
          <span className="text-[9px] text-slate-500 font-mono">{fScore}/100</span>
        </div>
        <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${scoreColor}`} style={{ width: `${fScore}%` }} />
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 pt-2 border-t border-slate-800/60">
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div><span className="text-slate-600">Best session:</span> <span className="text-slate-300 font-mono">{strategy.best_session}</span></div>
            <div><span className="text-slate-600">Best symbol:</span> <span className="text-slate-300 font-mono">{strategy.best_symbol}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[9px] text-emerald-600 uppercase tracking-widest mb-1.5">Strengths</div>
              {(strategy.strengths || []).map((s, i) => <p key={i} className="text-[10px] text-slate-400 mb-1">✓ {s}</p>)}
            </div>
            <div>
              <div className="text-[9px] text-rose-600 uppercase tracking-widest mb-1.5">Weaknesses</div>
              {(strategy.weaknesses || []).map((s, i) => <p key={i} className="text-[10px] text-slate-400 mb-1">✗ {s}</p>)}
            </div>
          </div>
          {strategy.playbook_suggestion && (
            <div className="p-3 bg-amber-950/15 border border-amber-900/30 rounded-sm">
              <div className="text-[9px] text-amber-500 uppercase tracking-widest mb-1">Playbook Rule to Add</div>
              <p className="text-[10px] text-amber-300 leading-relaxed font-mono">{strategy.playbook_suggestion}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function StrategyDetector({ trades }) {
  const [enabled, setEnabled] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['strategy-detect', trades.length],
    queryFn: () => detectStrategies(trades),
    enabled: enabled && trades.length >= 10,
    staleTime: 1000 * 60 * 30,
  });

  if (trades.length < 10) return (
    <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
      <TrendingUp className="w-6 h-6 text-slate-800 mx-auto mb-3" />
      <p className="text-xs text-slate-700">Log at least 10 trades to activate Strategy Detector.</p>
    </div>
  );

  if (!enabled) return (
    <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center space-y-4">
      <TrendingUp className="w-6 h-6 text-amber-600 mx-auto" />
      <div>
        <p className="text-sm text-white mb-1">Strategy Pattern Detection</p>
        <p className="text-xs text-slate-500">AI analyzes your {trades.length} trades to identify distinct trading strategies and suggest playbook rules.</p>
      </div>
      <button onClick={() => setEnabled(true)} className="px-5 py-2 border border-amber-500/50 text-amber-400 text-xs font-mono uppercase tracking-widest rounded-sm hover:bg-amber-950/20 transition-all">
        Detect My Strategies →
      </button>
    </div>
  );

  if (isLoading) return (
    <div className="p-12 text-center">
      <Loader2 className="w-5 h-5 text-amber-500 mx-auto mb-3 animate-spin" />
      <p className="text-xs text-slate-600">Detecting strategy patterns...</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {(data?.primary_edge || data?.improvement_priority) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.primary_edge && (
            <div className="p-4 bg-emerald-950/15 border border-emerald-800/30 rounded-sm">
              <div className="text-[9px] text-emerald-500 uppercase tracking-widest mb-1.5">Your Primary Edge</div>
              <p className="text-xs text-emerald-300 leading-relaxed font-mono">{data.primary_edge}</p>
            </div>
          )}
          {data.improvement_priority && (
            <div className="p-4 bg-amber-950/15 border border-amber-800/30 rounded-sm">
              <div className="text-[9px] text-amber-500 uppercase tracking-widest mb-1.5">Highest-Value Improvement</div>
              <p className="text-xs text-amber-300 leading-relaxed font-mono">{data.improvement_priority}</p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(data?.strategies || []).map((s, i) => <StrategyCard key={i} strategy={s} />)}
      </div>
    </div>
  );
}