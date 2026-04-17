import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Brain, TrendingUp, TrendingDown, Shield, BookOpen, Loader2, ChevronRight } from 'lucide-react';

const TABS = [
  { key: 'winning', label: 'Winning Patterns', icon: TrendingUp, color: 'emerald' },
  { key: 'losing', label: 'Losing Patterns', icon: TrendingDown, color: 'rose' },
  { key: 'risk', label: 'Risk & Discipline', icon: Shield, color: 'amber' },
  { key: 'study', label: 'Study Application', icon: BookOpen, color: 'violet' },
];

const COLOR = {
  emerald: { dot: 'bg-emerald-500', badge: 'bg-emerald-950/40 text-emerald-400 border-emerald-900/40', border: 'border-emerald-900/30', icon: 'text-emerald-400', bar: 'bg-emerald-600' },
  rose:    { dot: 'bg-rose-500',    badge: 'bg-rose-950/40 text-rose-400 border-rose-900/40',       border: 'border-rose-900/30',    icon: 'text-rose-400',    bar: 'bg-rose-600' },
  amber:   { dot: 'bg-amber-500',   badge: 'bg-amber-950/40 text-amber-400 border-amber-900/40',    border: 'border-amber-900/30',   icon: 'text-amber-400',   bar: 'bg-amber-600' },
  violet:  { dot: 'bg-violet-500',  badge: 'bg-violet-950/40 text-violet-400 border-violet-900/40', border: 'border-violet-900/30',  icon: 'text-violet-400',  bar: 'bg-violet-600' },
};

function InsightCard({ insight, color }) {
  const c = COLOR[color];
  return (
    <div className={`p-4 bg-[#0d1117] border ${c.border} rounded-sm`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-start gap-2">
          <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${c.dot}`} />
          <span className={`text-sm font-semibold ${c.icon}`}>{insight.title}</span>
        </div>
        {insight.frequency && (
          <span className={`text-[10px] px-2 py-0.5 border rounded-sm font-mono flex-shrink-0 ${c.badge}`}>
            {insight.frequency}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 leading-relaxed pl-3.5 mb-2">{insight.description}</p>
      {insight.action && (
        <div className={`flex items-center gap-1.5 text-[10px] pl-3.5 ${c.icon} opacity-80`}>
          <ChevronRight className="w-3 h-3" />
          {insight.action}
        </div>
      )}
      {insight.evidence_count && (
        <div className="text-[10px] text-slate-700 pl-3.5 mt-1 font-mono">
          Evidence: {insight.evidence_count} trade{insight.evidence_count !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}

export default function AIJournalAnalysis({ trades, accountId }) {
  const [activeTab, setActiveTab] = useState('winning');

  const { data: notes = [] } = useQuery({
    queryKey: ['notes'],
    queryFn: () => entities.Note.list('-created_date'),
    initialData: []
  });

  // Compute local stats — never double-count
  const closedTrades = (trades || []).filter(t => t.status === 'closed');
  const wins = closedTrades.filter(t => (t.pnl ?? 0) > 0);
  const losses = closedTrades.filter(t => (t.pnl ?? 0) < 0);
  const badTrades = (trades || []).filter(t => t.trade_quality === 'bad' || t.trade_quality === 'D' || t.trade_quality === 'C');
  const winRate = closedTrades.length > 0 ? ((wins.length / closedTrades.length) * 100).toFixed(1) : null;
  const totalPnL = closedTrades.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const avgWin = wins.length > 0 ? wins.reduce((s, t) => s + t.pnl, 0) / wins.length : 0;
  const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((s, t) => s + t.pnl, 0) / losses.length) : 0;
  const expectancy = closedTrades.length > 0
    ? ((wins.length / closedTrades.length) * avgWin) - ((losses.length / closedTrades.length) * avgLoss)
    : null;

  // Strategy performance — exclude quality labels
  const QUALITY_LABELS = new Set(['bad trade', 'bad', 'good trade', 'good', 'neutral', 'revenge', 'no-setup']);
  const strategyGroups = {};
  closedTrades.forEach(t => {
    const s = t.setup_type;
    if (!s || QUALITY_LABELS.has(s.toLowerCase())) return;
    if (!strategyGroups[s]) strategyGroups[s] = { wins: 0, total: 0, pnl: 0 };
    strategyGroups[s].total++;
    if ((t.pnl ?? 0) > 0) strategyGroups[s].wins++;
    strategyGroups[s].pnl += (t.pnl ?? 0);
  });
  const strategies = Object.entries(strategyGroups)
    .filter(([, v]) => v.total >= 2)
    .map(([name, v]) => ({ name, ...v, winRate: (v.wins / v.total * 100).toFixed(0) }))
    .sort((a, b) => b.pnl - a.pnl);

  const { data: analysis, isLoading } = useQuery({
    queryKey: ['journal-unified-analysis', accountId, trades?.length, notes.length],
    queryFn: async () => {
      if (!trades || trades.length < 3) return null;

      const knowledgeCtx = notes.length > 0
        ? `\n\nKNOWLEDGE BASE:\n${notes.map(n => `${n.title}: ${n.content?.slice(0, 400) || ''}`).join('\n---\n')}`
        : '';

      const tradeRows = trades.slice(0, 60).map(t =>
        `${t.symbol}|${t.direction}|${t.setup_type || ''}|PnL:${t.pnl ?? ''}|Q:${t.trade_quality || ''}|tags:${(t.tags || []).join(',')}|notes:${(t.notes || '').slice(0, 80)}`
      ).join('\n');

      return InvokeLLM({
        prompt: `You are an institutional trading performance analyst. Analyze this trading data and return EXACTLY 4 arrays of deduped, non-overlapping insights. Each insight must be unique — do NOT repeat the same concept across arrays.

TRADES (${trades.length} total):
${tradeRows}
${knowledgeCtx}

Rules:
- winning_patterns: setups/conditions that CAUSED wins. Max 4. No duplicates.
- losing_patterns: setups/conditions that CAUSED losses. Max 4. No duplicates. NEVER label a strategy as "Bad Trade".
- risk_discipline: risk management and rule adherence issues. Max 4.
- study_application: how well trader is applying knowledge base concepts. Max 3. If no notes, use general coaching advice.
- For strategy_performance, only include real strategy names (not quality labels like "bad trade").
- trade_quality_summary: count trades by quality field only.`,
        response_json_schema: {
          type: 'object',
          properties: {
            winning_patterns: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  frequency: { type: 'string' },
                  action: { type: 'string' },
                  evidence_count: { type: 'number' }
                }
              }
            },
            losing_patterns: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  frequency: { type: 'string' },
                  action: { type: 'string' },
                  evidence_count: { type: 'number' }
                }
              }
            },
            risk_discipline: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  frequency: { type: 'string' },
                  action: { type: 'string' },
                  evidence_count: { type: 'number' }
                }
              }
            },
            study_application: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  frequency: { type: 'string' },
                  action: { type: 'string' },
                  evidence_count: { type: 'number' }
                }
              }
            }
          }
        }
      });
    },
    enabled: !!trades && trades.length >= 3,
    staleTime: 5 * 60 * 1000
  });

  const tabData = {
    winning: analysis?.winning_patterns || [],
    losing: analysis?.losing_patterns || [],
    risk: analysis?.risk_discipline || [],
    study: analysis?.study_application || [],
  };

  const noTrades = !trades || trades.length === 0;
  const insufficientTrades = !noTrades && trades.length < 3;

  return (
    <div className="space-y-4">
      {/* Portfolio Snapshot */}
      <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-4">Execution Snapshot</div>
        {noTrades ? (
          <p className="text-xs text-slate-700">No trade data recorded. Begin structured execution to activate analytics.</p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Net P&L</div>
                <div className={`text-sm font-mono font-bold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {totalPnL >= 0 ? '+' : ''}${Math.abs(totalPnL).toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Win Rate</div>
                <div className={`text-sm font-mono font-bold ${parseFloat(winRate) >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {winRate !== null ? `${winRate}%` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Expectancy</div>
                <div className={`text-sm font-mono font-bold ${expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {expectancy !== null ? `${expectancy >= 0 ? '+' : ''}$${Math.abs(expectancy).toFixed(2)}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Exec. Quality</div>
                <div className="text-sm font-mono font-bold text-amber-400">
                  {badTrades.length > 0 ? `${badTrades.length} flagged` : 'Clean'}
                </div>
              </div>
            </div>

            {/* Trade quality summary */}
            <div className="pt-3 border-t border-slate-800/60">
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-2">Execution Quality Distribution</div>
              <div className="flex gap-2 flex-wrap">
                {['A+', 'A', 'B', 'C', 'D'].map(q => {
                  const count = (trades || []).filter(t => t.trade_quality === q).length;
                  if (count === 0) return null;
                  const colorMap = { 'A+': 'text-emerald-400 border-emerald-900/40 bg-emerald-950/20', 'A': 'text-emerald-400 border-emerald-900/40 bg-emerald-950/20', 'B': 'text-blue-400 border-blue-900/40 bg-blue-950/20', 'C': 'text-amber-400 border-amber-900/40 bg-amber-950/20', 'D': 'text-rose-400 border-rose-900/40 bg-rose-950/20' };
                  return (
                    <span key={q} className={`text-[10px] px-2 py-0.5 border rounded-sm font-mono ${colorMap[q]}`}>
                      {q}: {count}
                    </span>
                  );
                })}
                {(trades || []).filter(t => !t.trade_quality).length > 0 && (
                  <span className="text-[10px] px-2 py-0.5 border border-slate-800 rounded-sm font-mono text-slate-700">
                    Unrated: {(trades || []).filter(t => !t.trade_quality).length}
                  </span>
                )}
              </div>
            </div>

            {/* Strategy Performance — real strategies only */}
            {strategies.length > 0 && (
              <div className="pt-3 border-t border-slate-800/60">
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-2">Strategy Performance</div>
                <div className="space-y-2">
                  {strategies.slice(0, 4).map(s => (
                    <div key={s.name} className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 truncate max-w-[120px]">{s.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-600">{s.total}t</span>
                        <span className={`text-[10px] font-mono font-semibold ${parseInt(s.winRate) >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>{s.winRate}%</span>
                        <span className={`text-[10px] font-mono ${s.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {s.pnl >= 0 ? '+' : ''}${s.pnl.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI Insights — 4 tabs */}
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm overflow-hidden">
        <div className="flex border-b border-slate-800/60">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const c = COLOR[tab.color];
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex flex-col items-center gap-1 py-3 text-[9px] uppercase tracking-widest font-medium transition-all border-b-2 ${
                  isActive
                    ? `${c.icon} border-current bg-slate-900/40`
                    : 'text-slate-700 border-transparent hover:text-slate-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:block">{tab.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {insufficientTrades ? (
            <div className="py-6 text-center">
              <Brain className="w-8 h-8 text-slate-800 mx-auto mb-2" />
              <p className="text-xs text-slate-700">Log at least 3 trades to activate AI signal engine.</p>
            </div>
          ) : isLoading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-slate-700">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Analyzing execution patterns...</span>
            </div>
          ) : tabData[activeTab].length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-700">
              No signals detected for this category yet.
            </div>
          ) : (
            <div className="space-y-3">
              {tabData[activeTab].map((insight, idx) => (
                <InsightCard
                  key={idx}
                  insight={insight}
                  color={TABS.find(t => t.key === activeTab).color}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}