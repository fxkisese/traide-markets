import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { FileText, Loader2, TrendingUp, TrendingDown, Award, AlertTriangle } from 'lucide-react';
import { format, startOfWeek } from 'date-fns';

async function generateReport(trades, weekStart) {
  const weekTrades = trades.filter(t => t.exit_date && new Date(t.exit_date) >= weekStart);
  if (weekTrades.length === 0) return null;

  return InvokeLLM({
    prompt: `You are a professional trading desk analyst. Generate a weekly performance report for this trader.

Week: ${format(weekStart, 'MMM d')} – ${format(new Date(), 'MMM d, yyyy')}
Trades this week: ${weekTrades.length}

Trade data:
${JSON.stringify(weekTrades.map(t => ({
  date: t.exit_date?.split('T')[0],
  symbol: t.symbol, setup: t.setup_type, direction: t.direction,
  pnl: t.pnl, rr: t.rr_ratio, session: t.session, quality: t.trade_quality
})))}

Generate a professional trading desk style weekly report with:
1. executive_summary: 3-4 sentence executive summary of the week
2. net_pnl_assessment: assessment of the week's P&L performance
3. best_trade: description of the best trade this week and why
4. worst_trade: description of the worst trade and what went wrong
5. session_breakdown: performance by session (array with session, trades, result)
6. setup_breakdown: performance by setup type (array with setup, trades, win_rate, avg_pnl)
7. key_wins: array of 2-3 things done well
8. key_failures: array of 2-3 things that went wrong
9. next_week_focus: array of 3 specific action items for improvement
10. risk_discipline_rating: Excellent/Good/Average/Poor
11. consistency_rating: Excellent/Good/Average/Poor
12. overall_grade: A/B/C/D/F with brief justification`,
    response_json_schema: {
      type: 'object',
      properties: {
        executive_summary: { type: 'string' },
        net_pnl_assessment: { type: 'string' },
        best_trade: { type: 'string' },
        worst_trade: { type: 'string' },
        session_breakdown: { type: 'array', items: { type: 'object', properties: { session: { type: 'string' }, trades: { type: 'number' }, result: { type: 'string' } } } },
        setup_breakdown: { type: 'array', items: { type: 'object', properties: { setup: { type: 'string' }, trades: { type: 'number' }, win_rate: { type: 'number' }, avg_pnl: { type: 'number' } } } },
        key_wins: { type: 'array', items: { type: 'string' } },
        key_failures: { type: 'array', items: { type: 'string' } },
        next_week_focus: { type: 'array', items: { type: 'string' } },
        risk_discipline_rating: { type: 'string' },
        consistency_rating: { type: 'string' },
        overall_grade: { type: 'string' },
      }
    }
  });
}

export default function WeeklyReport({ trades, accounts }) {
  const [enabled, setEnabled] = useState(false);
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekTrades = trades.filter(t => t.exit_date && new Date(t.exit_date) >= weekStart);

  const totalPnL = weekTrades.reduce((a, t) => a + (t.pnl || 0), 0);
  const wins = weekTrades.filter(t => (t.pnl || 0) > 0).length;

  const { data, isLoading } = useQuery({
    queryKey: ['weekly-report', weekStart.toISOString(), weekTrades.length],
    queryFn: () => generateReport(trades, weekStart),
    enabled: enabled && weekTrades.length > 0,
    staleTime: 1000 * 60 * 60,
  });

  const gradeColor = { A: 'text-emerald-400', B: 'text-blue-400', C: 'text-amber-400', D: 'text-orange-400', F: 'text-rose-400' };
  const ratingColor = { Excellent: 'text-emerald-400', Good: 'text-blue-400', Average: 'text-amber-400', Poor: 'text-rose-400' };

  return (
    <div className="space-y-4">
      {/* Week Summary Header */}
      <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">Current Week</div>
            <div className="text-sm font-bold text-white">{format(weekStart, 'MMM d')} – {format(new Date(), 'MMM d, yyyy')}</div>
          </div>
          <div className="flex gap-4">
            <div className="text-center">
              <div className={`text-lg font-mono font-bold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totalPnL >= 0 ? '+' : ''}${Math.abs(totalPnL).toFixed(2)}
              </div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest">Net P&L</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-mono font-bold text-white">{weekTrades.length}</div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest">Trades</div>
            </div>
            <div className="text-center">
              <div className={`text-lg font-mono font-bold ${wins / (weekTrades.length || 1) >= 0.5 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {weekTrades.length > 0 ? Math.round((wins / weekTrades.length) * 100) : 0}%
              </div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest">Win Rate</div>
            </div>
          </div>
        </div>
      </div>

      {weekTrades.length === 0 ? (
        <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
          <FileText className="w-6 h-6 text-slate-800 mx-auto mb-3" />
          <p className="text-xs text-slate-700">No trades recorded this week yet.</p>
        </div>
      ) : !enabled ? (
        <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center space-y-4">
          <FileText className="w-6 h-6 text-cyan-600 mx-auto" />
          <div>
            <p className="text-sm text-white mb-1">Weekly Performance Report</p>
            <p className="text-xs text-slate-500">Generate a professional trading desk report for your {weekTrades.length} trades this week.</p>
          </div>
          <button onClick={() => setEnabled(true)} className="px-5 py-2 border border-cyan-500/50 text-cyan-400 text-xs font-mono uppercase tracking-widest rounded-sm hover:bg-cyan-950/20 transition-all">
            Generate Report →
          </button>
        </div>
      ) : isLoading ? (
        <div className="p-12 text-center">
          <Loader2 className="w-5 h-5 text-cyan-500 mx-auto mb-3 animate-spin" />
          <p className="text-xs text-slate-600">Generating professional report...</p>
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Grade + Ratings */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
              <div className={`text-4xl font-bold font-mono ${gradeColor[data.overall_grade?.[0]] || 'text-slate-400'}`}>{data.overall_grade?.[0] || '—'}</div>
              <div className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">Overall Grade</div>
            </div>
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
              <div className={`text-sm font-bold font-mono ${ratingColor[data.risk_discipline_rating] || 'text-slate-400'}`}>{data.risk_discipline_rating}</div>
              <div className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">Risk Discipline</div>
            </div>
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
              <div className={`text-sm font-bold font-mono ${ratingColor[data.consistency_rating] || 'text-slate-400'}`}>{data.consistency_rating}</div>
              <div className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">Consistency</div>
            </div>
          </div>

          {/* Executive Summary */}
          <div className="p-4 bg-[#0d1117] border border-cyan-900/30 rounded-sm">
            <div className="text-[9px] text-cyan-400 uppercase tracking-widest mb-2">Executive Summary</div>
            <p className="text-xs text-slate-300 leading-relaxed">{data.executive_summary}</p>
            {data.net_pnl_assessment && <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">{data.net_pnl_assessment}</p>}
          </div>

          {/* Best / Worst Trade */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 bg-emerald-950/10 border border-emerald-800/30 rounded-sm">
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-[9px] text-emerald-500 uppercase tracking-widest">Best Trade</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{data.best_trade}</p>
            </div>
            <div className="p-4 bg-rose-950/10 border border-rose-800/30 rounded-sm">
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                <span className="text-[9px] text-rose-500 uppercase tracking-widest">Worst Trade</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{data.worst_trade}</p>
            </div>
          </div>

          {/* Setup breakdown */}
          {data.setup_breakdown?.length > 0 && (
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-3">Setup Performance This Week</div>
              <div className="space-y-1.5">
                {data.setup_breakdown.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 text-[10px]">
                    <span className="text-slate-400 font-mono w-40 truncate">{s.setup || 'Unknown'}</span>
                    <span className="text-slate-600">{s.trades}t</span>
                    <span className={`font-mono ${(s.win_rate || 0) >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>{s.win_rate}%</span>
                    <span className={`font-mono ml-auto ${(s.avg_pnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>${(s.avg_pnl || 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wins / Failures / Next Week */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="flex items-center gap-1.5 mb-2"><Award className="w-3 h-3 text-emerald-500" /><span className="text-[9px] text-emerald-500 uppercase tracking-widest">Executed Well</span></div>
              {(data.key_wins || []).map((w, i) => <p key={i} className="text-[10px] text-slate-400 mb-1.5">✓ {w}</p>)}
            </div>
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="flex items-center gap-1.5 mb-2"><AlertTriangle className="w-3 h-3 text-rose-500" /><span className="text-[9px] text-rose-500 uppercase tracking-widest">Needs Work</span></div>
              {(data.key_failures || []).map((f, i) => <p key={i} className="text-[10px] text-slate-400 mb-1.5">✗ {f}</p>)}
            </div>
            <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="flex items-center gap-1.5 mb-2"><span className="text-[9px] text-blue-400 uppercase tracking-widest">Next Week Focus</span></div>
              {(data.next_week_focus || []).map((f, i) => <p key={i} className="text-[10px] text-slate-400 mb-1.5">{i + 1}. {f}</p>)}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}