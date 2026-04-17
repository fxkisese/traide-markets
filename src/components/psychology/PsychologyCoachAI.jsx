import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Loader2 } from 'lucide-react';
import { computeESI, computeDisciplineScore, computeTiltRisk, detectRevengeTrades, detectRapidFire } from './psychologyEngine';

async function fetchCoachInsight(trades, logs) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length < 3 || logs.length < 2) return null;
  const revenge = detectRevengeTrades(trades);
  const rapid = detectRapidFire(trades);
  const esi = computeESI(logs);
  const ds = computeDisciplineScore(trades, revenge, rapid);
  const tilt = computeTiltRisk(trades, logs);

  const byEmotion = {};
  logs.forEach(l => {
    const em = l.pre_trade_emotion || 'unlogged';
    if (!byEmotion[em]) byEmotion[em] = { count: 0, intensity: 0 };
    byEmotion[em].count++;
    byEmotion[em].intensity += l.intensity || 5;
  });

  return InvokeLLM({
    prompt: `You are a specialized trading psychology coach. Analyze this trader's behavior data and generate a focused coaching report.

DATA:
- Emotional Stability Index: ${esi ?? 'N/A'}/100
- Discipline Score: ${ds ?? 'N/A'}/100
- Current Tilt Risk: ${tilt}
- Revenge trades: ${revenge.length}
- Rapid-fire trades: ${rapid.length}
- Emotion log count: ${logs.length}
- Trade count: ${closed.length}
- Emotion frequency: ${JSON.stringify(byEmotion)}
- Recent notes: ${logs.slice(0, 5).map(l => l.notes).filter(Boolean).join(' | ')}

Generate exactly:
1. insight: A specific evidence-based observation (1-2 sentences)
2. root_cause: The psychological root cause hypothesis
3. action: One concrete action for the next session
4. rule: One prevention rule (if X → then Y format)`,
    response_json_schema: {
      type: 'object',
      properties: {
        insight: { type: 'string' },
        root_cause: { type: 'string' },
        action: { type: 'string' },
        rule: { type: 'string' },
      }
    }
  });
}

export default function PsychologyCoachAI({ trades, logs }) {
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['psych-coach', trades.filter(t => t.status === 'closed').length, logs.length],
    queryFn: () => fetchCoachInsight(trades, logs),
    staleTime: 1000 * 60 * 20,
    enabled: trades.filter(t => t.status === 'closed').length >= 3 && logs.length >= 2,
  });

  const ITEMS = data ? [
    { label: 'Insight', value: data.insight, color: 'border-blue-900/30 bg-blue-950/10', tag: 'text-blue-400' },
    { label: 'Root Cause', value: data.root_cause, color: 'border-amber-900/30 bg-amber-950/10', tag: 'text-amber-400' },
    { label: 'Next Session Action', value: data.action, color: 'border-emerald-900/30 bg-emerald-950/10', tag: 'text-emerald-400' },
    { label: 'Prevention Rule', value: data.rule, color: 'border-purple-900/30 bg-purple-950/10', tag: 'text-purple-400' },
  ] : [];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-purple-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Psychology Coach AI</h2>
        <button onClick={() => refetch()} disabled={isFetching} className="ml-auto text-slate-700 hover:text-slate-400 transition-colors">
          <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {(trades.filter(t => t.status === 'closed').length < 3 || logs.length < 2) ? (
        <div className="p-5 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
          <div className="text-[10px] text-slate-700">Log 3+ trades and 2+ emotions to unlock Psychology Coach</div>
        </div>
      ) : isLoading || isFetching ? (
        <div className="p-5 bg-[#080c12] border border-slate-800/60 rounded-sm flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 text-slate-600 animate-spin" />
          <span className="text-[10px] text-slate-700">Analyzing your psychological patterns…</span>
        </div>
      ) : !data ? (
        <div className="p-5 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
          <button onClick={() => refetch()} className="text-[10px] text-slate-600 underline">Generate insight</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ITEMS.map(item => (
            <div key={item.label} className={`p-4 border rounded-sm ${item.color}`}>
              <div className={`text-[8px] font-bold uppercase tracking-widest mb-1.5 ${item.tag}`}>{item.label}</div>
              <p className="text-[10px] text-slate-300 leading-relaxed">{item.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}