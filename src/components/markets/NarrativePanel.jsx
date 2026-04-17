import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Zap } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const CONFIDENCE_BAR = {
  high: 'bg-emerald-500',
  medium: 'bg-amber-500',
  low: 'bg-slate-600',
};

export default function NarrativePanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['market-narrative'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are a senior institutional macro strategist at a top-tier investment bank. Based on current global market conditions as of ${new Date().toISOString().split('T')[0]}, identify the top 3 dominant market narratives right now.

For each narrative provide:
- title: short institutional name (e.g., "Higher-For-Longer Rates")
- confidence: "high", "medium", or "low"
- confidence_pct: number 0-100
- summary: 1-sentence institutional summary of the theme
- drivers: array of 3 key macro drivers
- affected_markets: array of 4 most affected asset classes
- next_catalyst: most important upcoming event to watch

Be precise, factual, and institutional in tone. No hype. Use Bloomberg/Reuters editorial standards.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            narratives: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  confidence: { type: 'string' },
                  confidence_pct: { type: 'number' },
                  summary: { type: 'string' },
                  drivers: { type: 'array', items: { type: 'string' } },
                  affected_markets: { type: 'array', items: { type: 'string' } },
                  next_catalyst: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res;
    },
    staleTime: 15 * 60 * 1000,
  });

  const narratives = data?.narratives || [];

  return (
    <IntegrationGate error={error}>
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] font-semibold text-white uppercase tracking-widest">Active Market Narratives</span>
          </div>
          <span className="text-[8px] text-slate-700 font-mono">Institutional Intelligence</span>
        </div>

        {isLoading ? (
          <div className="px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map(i => (
              <div key={i} className="space-y-2 animate-pulse">
                <div className="h-3 bg-slate-800 rounded w-3/4" />
                <div className="h-2 bg-slate-800/60 rounded w-full" />
                <div className="h-1.5 bg-slate-800/40 rounded-full w-full" />
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-5">
            {narratives.map((n, i) => (
              <div key={i} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[11px] font-semibold text-white leading-tight">{n.title}</h3>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-sm flex-shrink-0 ${
                    n.confidence === 'high' ? 'bg-emerald-900/40 text-emerald-400 border border-emerald-800/40' :
                    n.confidence === 'medium' ? 'bg-amber-900/40 text-amber-400 border border-amber-800/40' :
                    'bg-slate-800 text-slate-500'
                  }`}>{n.confidence}</span>
                </div>
                <div className="h-0.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CONFIDENCE_BAR[n.confidence] || 'bg-slate-600'}`}
                    style={{ width: `${n.confidence_pct}%` }}
                  />
                </div>
                <p className="text-[9px] text-slate-500 leading-relaxed">{n.summary}</p>
                <div>
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Drivers</div>
                  <ul className="space-y-0.5">
                    {n.drivers?.slice(0, 3).map((d, j) => (
                      <li key={j} className="text-[9px] text-slate-500 flex items-center gap-1.5">
                        <span className="text-amber-500/60">›</span>{d}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-1">
                  {n.affected_markets?.slice(0, 4).map((m, j) => (
                    <span key={j} className="text-[8px] px-1.5 py-0.5 bg-slate-800/60 text-slate-500 rounded-sm border border-slate-800">
                      {m}
                    </span>
                  ))}
                </div>
                {n.next_catalyst && (
                  <div className="pt-2 border-t border-slate-800/60">
                    <span className="text-[8px] text-slate-700 uppercase tracking-widest">Watch → </span>
                    <span className="text-[9px] text-blue-400">{n.next_catalyst}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </IntegrationGate>
  );
}