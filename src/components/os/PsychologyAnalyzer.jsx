import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Brain, TrendingDown, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

async function analyzePsychology(trades) {
  const summary = trades.slice(-100).map(t => ({
    date: t.entry_date?.split('T')[0],
    pnl: t.pnl,
    setup: t.setup_type,
    emotions: t.emotions,
    mistakes: t.mistakes,
    quality: t.trade_quality,
    session: t.session,
  }));

  return InvokeLLM({
    prompt: `You are a professional trading psychologist AI. Analyze this trader's behavioral patterns from their trade data.

Trade history (last ${summary.length} trades):
${JSON.stringify(summary, null, 2)}

Identify behavioral patterns, emotional tendencies, and psychological risks. Provide:

1. A list of 3-6 specific behavioral_patterns detected (each with: pattern name, evidence, impact, recommendation)
2. emotional_summary: Overall assessment of emotional control
3. top_risk: The single most dangerous psychological pattern right now
4. discipline_score: 0-100 score for trading discipline
5. revenge_trading_detected: boolean
6. overtrading_risk: Low/Medium/High
7. fear_exits_detected: boolean
8. weekly_pattern: any day/session where performance notably worsens
9. loss_streak_behavior: what happens after consecutive losses`,
    response_json_schema: {
      type: 'object',
      properties: {
        behavioral_patterns: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              pattern: { type: 'string' },
              evidence: { type: 'string' },
              impact: { type: 'string' },
              recommendation: { type: 'string' },
            }
          }
        },
        emotional_summary: { type: 'string' },
        top_risk: { type: 'string' },
        discipline_score: { type: 'number' },
        revenge_trading_detected: { type: 'boolean' },
        overtrading_risk: { type: 'string' },
        fear_exits_detected: { type: 'boolean' },
        weekly_pattern: { type: 'string' },
        loss_streak_behavior: { type: 'string' },
      }
    }
  });
}

export default function PsychologyAnalyzer({ trades }) {
  const [enabled, setEnabled] = useState(false);
  const closedTrades = trades.filter(t => t.status === 'closed');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['psych-analysis', closedTrades.length],
    queryFn: () => analyzePsychology(closedTrades),
    enabled: enabled && closedTrades.length >= 5,
    staleTime: 1000 * 60 * 30,
  });

  const score = data?.discipline_score || 0;
  const scoreColor = score >= 75 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="space-y-4">
      {closedTrades.length < 5 ? (
        <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
          <Brain className="w-6 h-6 text-slate-800 mx-auto mb-3" />
          <p className="text-xs text-slate-700">Log at least 5 trades to activate Psychology Analyzer.</p>
        </div>
      ) : !enabled ? (
        <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center space-y-4">
          <Brain className="w-6 h-6 text-purple-600 mx-auto" />
          <div>
            <p className="text-sm text-white mb-1">Behavioral Pattern Analysis</p>
            <p className="text-xs text-slate-500">Analyzes your {closedTrades.length} trades to detect revenge trading, fear exits, overtrading, and discipline gaps.</p>
          </div>
          <button onClick={() => setEnabled(true)}
            className="px-5 py-2 border border-purple-500/50 text-purple-400 text-xs font-mono uppercase tracking-widest rounded-sm hover:bg-purple-950/20 transition-all">
            Run Psychology Analysis →
          </button>
        </div>
      ) : isLoading ? (
        <div className="p-12 text-center">
          <Loader2 className="w-5 h-5 text-purple-500 mx-auto mb-3 animate-spin" />
          <p className="text-xs text-slate-600">Analyzing behavioral patterns...</p>
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Score row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
              <div className={`text-3xl font-bold font-mono ${scoreColor}`}>{score}</div>
              <div className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">Discipline Score</div>
            </div>
            {[
              { label: 'Revenge Trading', value: data.revenge_trading_detected ? 'Detected' : 'Clear', color: data.revenge_trading_detected ? 'text-rose-400' : 'text-emerald-400' },
              { label: 'Overtrading Risk', value: data.overtrading_risk || '—', color: data.overtrading_risk === 'High' ? 'text-rose-400' : data.overtrading_risk === 'Medium' ? 'text-amber-400' : 'text-emerald-400' },
              { label: 'Fear Exits', value: data.fear_exits_detected ? 'Detected' : 'Clear', color: data.fear_exits_detected ? 'text-amber-400' : 'text-emerald-400' },
            ].map(m => (
              <div key={m.label} className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
                <div className={`text-sm font-bold font-mono ${m.color}`}>{m.value}</div>
                <div className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">{m.label}</div>
              </div>
            ))}
          </div>

          {/* Top Risk */}
          {data.top_risk && (
            <div className="flex items-start gap-3 p-4 bg-rose-950/15 border border-rose-800/40 rounded-sm">
              <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-[9px] text-rose-500 uppercase tracking-widest mb-1">Top Risk Identified</div>
                <p className="text-xs text-rose-300 leading-relaxed">{data.top_risk}</p>
              </div>
            </div>
          )}

          {/* Emotional Summary */}
          {data.emotional_summary && (
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="text-[9px] text-purple-400 uppercase tracking-widest mb-2">Psychological Profile</div>
              <p className="text-xs text-slate-400 leading-relaxed">{data.emotional_summary}</p>
              {data.weekly_pattern && <p className="text-[10px] text-slate-600 mt-2 font-mono">{data.weekly_pattern}</p>}
              {data.loss_streak_behavior && <p className="text-[10px] text-slate-600 mt-1 font-mono">{data.loss_streak_behavior}</p>}
            </div>
          )}

          {/* Behavioral Patterns */}
          {data.behavioral_patterns?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.behavioral_patterns.map((p, i) => (
                <div key={i} className="p-4 bg-[#0d1117] border border-purple-900/30 rounded-sm space-y-2">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="w-3.5 h-3.5 text-purple-500" />
                    <span className="text-xs font-semibold text-white">{p.pattern}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed">{p.evidence}</p>
                  <p className="text-[10px] text-rose-400 leading-relaxed">{p.impact}</p>
                  <div className="pt-1.5 border-t border-slate-800/60">
                    <span className="text-[9px] text-purple-400 uppercase tracking-widest">Fix: </span>
                    <span className="text-[10px] text-slate-400">{p.recommendation}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button onClick={() => refetch()} className="flex items-center gap-1.5 text-[9px] text-slate-600 hover:text-slate-400 transition-colors uppercase tracking-widest">
              <RefreshCw className="w-3 h-3" /> Refresh Analysis
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}