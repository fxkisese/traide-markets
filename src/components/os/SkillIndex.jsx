import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Trophy, Loader2, TrendingUp } from 'lucide-react';

async function computeSkillIndex(trades, accounts) {
  const closedTrades = trades.filter(t => t.status === 'closed');
  const wins = closedTrades.filter(t => (t.pnl || 0) > 0);
  const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;
  const pf = (() => {
    const gross_w = wins.reduce((a, t) => a + (t.pnl || 0), 0);
    const gross_l = Math.abs(closedTrades.filter(t => (t.pnl || 0) < 0).reduce((a, t) => a + (t.pnl || 0), 0));
    return gross_l > 0 ? gross_w / gross_l : 0;
  })();
  const avgRR = closedTrades.filter(t => t.rr_ratio).reduce((a, t) => a + t.rr_ratio, 0) / (closedTrades.filter(t => t.rr_ratio).length || 1);

  return InvokeLLM({
    prompt: `You are a professional trading performance evaluator. Compute a comprehensive Trader Skill Index.

Trader data:
- Total trades: ${closedTrades.length}
- Win rate: ${winRate.toFixed(1)}%
- Profit factor: ${pf.toFixed(2)}
- Average RR: ${avgRR.toFixed(2)}
- Accounts: ${accounts.length}
- Setup types used: ${[...new Set(closedTrades.map(t => t.setup_type).filter(Boolean))].join(', ')}
- Sessions traded: ${[...new Set(closedTrades.map(t => t.session).filter(Boolean))].join(', ')}
- Trade qualities: ${JSON.stringify(closedTrades.reduce((a, t) => { if(t.trade_quality) a[t.trade_quality] = (a[t.trade_quality]||0)+1; return a; }, {}))}

Score each category 0-100 and provide:
1. market_understanding: score + explanation (understanding of market structure, sessions, setups)
2. execution_discipline: score + explanation (following rules, entry quality)
3. risk_management: score + explanation (position sizing, drawdown control, RR ratios)
4. strategy_consistency: score + explanation (consistent edge, not random setups)
5. overall_score: weighted average
6. trader_level: Novice/Developing/Intermediate/Advanced/Expert
7. primary_strength: trader's single biggest strength
8. critical_gap: the most important skill gap to close
9. next_milestone: specific achievement that would move them to next level
10. comparison_context: how this score compares to typical retail traders`,
    response_json_schema: {
      type: 'object',
      properties: {
        market_understanding: { type: 'object', properties: { score: { type: 'number' }, explanation: { type: 'string' } } },
        execution_discipline: { type: 'object', properties: { score: { type: 'number' }, explanation: { type: 'string' } } },
        risk_management: { type: 'object', properties: { score: { type: 'number' }, explanation: { type: 'string' } } },
        strategy_consistency: { type: 'object', properties: { score: { type: 'number' }, explanation: { type: 'string' } } },
        overall_score: { type: 'number' },
        trader_level: { type: 'string' },
        primary_strength: { type: 'string' },
        critical_gap: { type: 'string' },
        next_milestone: { type: 'string' },
        comparison_context: { type: 'string' },
      }
    }
  });
}

function RingGauge({ score, color, size = 100 }) {
  const r = size / 2 - 12;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', display: 'block' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#111827" strokeWidth={8} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="text-lg font-bold font-mono text-white">{score}</span>
      </div>
    </div>
  );
}

const CATEGORIES = [
  { key: 'market_understanding', label: 'Market Understanding', color: '#38bdf8' },
  { key: 'execution_discipline', label: 'Execution Discipline', color: '#00ff88' },
  { key: 'risk_management',      label: 'Risk Management',      color: '#ffb347' },
  { key: 'strategy_consistency', label: 'Strategy Consistency', color: '#c084fc' },
];

const LEVEL_COLOR = {
  Novice: 'text-slate-400', Developing: 'text-amber-400', Intermediate: 'text-blue-400',
  Advanced: 'text-emerald-400', Expert: 'text-yellow-400'
};

export default function SkillIndex({ trades, accounts }) {
  const [enabled, setEnabled] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['skill-index', trades.length],
    queryFn: () => computeSkillIndex(trades, accounts),
    enabled: enabled && trades.length >= 5,
    staleTime: 1000 * 60 * 60,
  });

  if (trades.length < 5) return (
    <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
      <Trophy className="w-6 h-6 text-slate-800 mx-auto mb-3" />
      <p className="text-xs text-slate-700">Log at least 5 trades to compute your Trader Skill Index.</p>
    </div>
  );

  if (!enabled) return (
    <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center space-y-4">
      <Trophy className="w-6 h-6 text-yellow-500 mx-auto" />
      <div>
        <p className="text-sm text-white mb-1">Trader Skill Index</p>
        <p className="text-xs text-slate-500">AI scores your trading across 4 dimensions: Market Understanding, Execution, Risk Management, Strategy Consistency.</p>
      </div>
      <button onClick={() => setEnabled(true)} className="px-5 py-2 border border-yellow-500/50 text-yellow-400 text-xs font-mono uppercase tracking-widest rounded-sm hover:bg-yellow-950/20 transition-all">
        Compute My Skill Index →
      </button>
    </div>
  );

  if (isLoading) return (
    <div className="p-12 text-center">
      <Loader2 className="w-5 h-5 text-yellow-500 mx-auto mb-3 animate-spin" />
      <p className="text-xs text-slate-600">Computing Trader Skill Index...</p>
    </div>
  );

  if (!data) return null;

  return (
    <div className="space-y-4">
      {/* Main score */}
      <div className="p-6 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center gap-8 flex-wrap">
          <div className="text-center">
            <div className="text-6xl font-bold font-mono text-white mb-1">{data.overall_score}</div>
            <div className="text-[9px] text-slate-600 uppercase tracking-widest">Trader Skill Index</div>
            <div className={`text-sm font-semibold mt-1 ${LEVEL_COLOR[data.trader_level] || 'text-slate-400'}`}>{data.trader_level}</div>
          </div>
          <div className="flex gap-6 flex-wrap">
            {CATEGORIES.map(cat => (
              <div key={cat.key} className="flex flex-col items-center gap-2">
                <RingGauge score={data[cat.key]?.score || 0} color={cat.color} size={80} />
                <div className="text-[8px] text-slate-600 uppercase tracking-widest text-center" style={{ maxWidth: 80 }}>{cat.label}</div>
              </div>
            ))}
          </div>
          {data.comparison_context && (
            <p className="text-[10px] text-slate-500 leading-relaxed max-w-xs flex-1">{data.comparison_context}</p>
          )}
        </div>
      </div>

      {/* Category breakdowns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {CATEGORIES.map(cat => {
          const d = data[cat.key];
          if (!d) return null;
          const pct = d.score || 0;
          return (
            <div key={cat.key} className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">{cat.label}</span>
                <span className="text-xs font-mono" style={{ color: cat.color }}>{pct}/100</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: cat.color }} />
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">{d.explanation}</p>
            </div>
          );
        })}
      </div>

      {/* Strength / Gap / Milestone */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 bg-emerald-950/10 border border-emerald-800/30 rounded-sm">
          <div className="text-[9px] text-emerald-500 uppercase tracking-widest mb-2">Primary Strength</div>
          <p className="text-[11px] text-emerald-300 leading-relaxed">{data.primary_strength}</p>
        </div>
        <div className="p-4 bg-rose-950/10 border border-rose-800/30 rounded-sm">
          <div className="text-[9px] text-rose-500 uppercase tracking-widest mb-2">Critical Gap</div>
          <p className="text-[11px] text-rose-300 leading-relaxed">{data.critical_gap}</p>
        </div>
        <div className="p-4 bg-blue-950/10 border border-blue-800/30 rounded-sm">
          <div className="flex items-center gap-1.5 mb-2"><TrendingUp className="w-3 h-3 text-blue-400" /><span className="text-[9px] text-blue-400 uppercase tracking-widest">Next Milestone</span></div>
          <p className="text-[11px] text-blue-300 leading-relaxed">{data.next_milestone}</p>
        </div>
      </div>
    </div>
  );
}