import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Network } from 'lucide-react';

export default function CrossAssetPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ['cross-asset'],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `Identify the top 3 active cross-asset market dynamics RIGHT NOW.

Examples:
- "Risk-off flow: Equities down, bonds/gold up"
- "Dollar strength pressuring emerging markets"
- "Commodity rally lifting inflation-sensitive sectors"

For each dynamic provide:
- pattern (brief description)
- drivers (array of reasons)
- affected_assets (array of tickers/classes)
- confidence (high/medium/low)

Be specific and use real market context.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            dynamics: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  pattern: { type: 'string' },
                  drivers: { type: 'array', items: { type: 'string' } },
                  affected_assets: { type: 'array', items: { type: 'string' } },
                  confidence: { type: 'string', enum: ['high','medium','low'] },
                },
              },
            },
          },
        },
      });
      return result.dynamics || [];
    },
    refetchInterval: 20 * 60 * 1000,
  });

  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm">
      <div className="flex items-center gap-2 mb-3">
        <Network className="w-3.5 h-3.5 text-slate-600" />
        <span className="text-[9px] text-slate-600 uppercase tracking-widest font-semibold">Cross-Asset Dynamics</span>
      </div>
      {isLoading ? (
        <div className="text-[9px] text-slate-700 animate-pulse py-4 text-center">Analyzing cross-asset flows…</div>
      ) : (
        <div className="space-y-2.5">
          {data?.map((dyn, i) => (
            <div key={i} className="p-2.5 bg-slate-900/40 border border-slate-800/40 rounded-sm">
              <div className="text-[10px] font-semibold text-slate-300 mb-1.5">{dyn.pattern}</div>
              <div className="space-y-1">
                {dyn.drivers?.map((d, j) => (
                  <div key={j} className="text-[9px] text-slate-500 leading-relaxed pl-2 border-l border-slate-800">• {d}</div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {dyn.affected_assets?.map(a => (
                  <span key={a} className="text-[7px] font-mono px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-600 rounded-sm">{a}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}