import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function MacroDriversPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ['macro-drivers'],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `You are a macro intelligence analyst. Identify the top 5 active macro drivers affecting global markets RIGHT NOW.

For each driver provide:
- name (concise, e.g., "Fed Rate Path", "China Growth Slowdown", "Oil Supply Shock")
- impact (bullish/bearish/neutral)
- affected_markets (array of asset classes: equities, bonds, fx, commodities, crypto)
- strength (1-10)
- next_catalyst (when this driver gets updated, e.g., "FOMC Dec 18", "China PMI Jan 1")

Be specific and data-driven. Use real current events.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            drivers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  impact: { type: 'string', enum: ['bullish','bearish','neutral'] },
                  affected_markets: { type: 'array', items: { type: 'string' } },
                  strength: { type: 'number' },
                  next_catalyst: { type: 'string' },
                },
              },
            },
          },
        },
      });
      return result.drivers || [];
    },
    refetchInterval: 15 * 60 * 1000,
  });

  const drivers = data || [];

  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm">
      <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-3 font-semibold">Active Macro Drivers</div>
      {isLoading ? (
        <div className="text-[9px] text-slate-700 animate-pulse py-4 text-center">Scanning macro landscape…</div>
      ) : (
        <div className="space-y-2">
          {drivers.map((d, i) => {
            const Icon = d.impact === 'bullish' ? TrendingUp : d.impact === 'bearish' ? TrendingDown : Minus;
            const color = d.impact === 'bullish' ? 'text-emerald-400' : d.impact === 'bearish' ? 'text-rose-400' : 'text-slate-500';
            return (
              <div key={i} className="p-2.5 bg-slate-900/40 border border-slate-800/40 rounded-sm">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`w-3 h-3 ${color}`} />
                  <span className="text-[10px] font-semibold text-slate-300 flex-1">{d.name}</span>
                  <span className="text-[8px] font-mono text-slate-700">{d.strength}/10</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-1">
                  {d.affected_markets?.map(m => (
                    <span key={m} className="text-[7px] px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-600 rounded-sm uppercase">{m}</span>
                  ))}
                </div>
                {d.next_catalyst && (
                  <div className="text-[8px] text-slate-600 mt-1">Next: {d.next_catalyst}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}