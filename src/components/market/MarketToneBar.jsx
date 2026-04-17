import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function MarketToneBar() {
  const { data, isLoading } = useQuery({
    queryKey: ['market-tone-bar'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are a real-time market intelligence system. Current UTC: ${new Date().toISOString()}

Provide a concise institutional market tone summary for right now.
- Overall risk tone (Risk-On / Risk-Off / Mixed)
- US equities direction
- Dollar (DXY) direction  
- Gold direction
- Oil direction
- Bond yield direction (10Y US)
- Top 1 active market narrative (e.g., "Higher-for-Longer", "Soft Landing", "Recession Risk")
- 1-line desk note (professional, Bloomberg-style)`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            overall_tone: { type: 'string' },
            equities: { type: 'string', enum: ['Bullish', 'Bearish', 'Mixed', 'Flat'] },
            dollar: { type: 'string', enum: ['Stronger', 'Weaker', 'Flat'] },
            gold: { type: 'string', enum: ['Up', 'Down', 'Flat'] },
            oil: { type: 'string', enum: ['Up', 'Down', 'Flat'] },
            bonds: { type: 'string', enum: ['Yields Rising', 'Yields Falling', 'Flat'] },
            narrative: { type: 'string' },
            desk_note: { type: 'string' },
          }
        }
      });
      return res;
    },
    refetchInterval: 15 * 60 * 1000,
    staleTime: 14 * 60 * 1000,
  });

  const toneColor = data?.overall_tone?.includes('On') || data?.equities === 'Bullish'
    ? 'text-emerald-400' : data?.overall_tone?.includes('Off') || data?.equities === 'Bearish'
    ? 'text-rose-400' : 'text-amber-400';

  const assets = [
    { label: 'EQUITIES', value: data?.equities, up: ['Bullish'], down: ['Bearish'] },
    { label: 'DXY', value: data?.dollar, up: ['Stronger'], down: ['Weaker'] },
    { label: 'GOLD', value: data?.gold, up: ['Up'], down: ['Down'] },
    { label: 'OIL', value: data?.oil, up: ['Up'], down: ['Down'] },
    { label: '10Y YIELD', value: data?.bonds, up: ['Yields Rising'], down: ['Yields Falling'] },
  ];

  if (isLoading) return (
    <div className="h-9 bg-[#080c12] border-b border-slate-800/60 flex items-center px-4">
      <div className="text-[8px] text-slate-800 uppercase tracking-widest animate-pulse">Loading market tone…</div>
    </div>
  );

  return (
    <div className="bg-[#080c12] border border-slate-800/60 rounded-sm px-4 py-2.5 flex flex-wrap items-center gap-4">
      {/* Tone */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`w-1.5 h-1.5 rounded-full ${toneColor === 'text-emerald-400' ? 'bg-emerald-500' : toneColor === 'text-rose-400' ? 'bg-rose-500' : 'bg-amber-500'} animate-pulse`} />
        <span className={`text-[9px] font-mono font-bold ${toneColor}`}>{data?.overall_tone || 'MIXED'}</span>
      </div>

      <div className="w-px h-4 bg-slate-800 flex-shrink-0" />

      {/* Assets */}
      {assets.map(a => {
        const isUp = a.up?.includes(a.value);
        const isDown = a.down?.includes(a.value);
        const color = isUp ? 'text-emerald-400' : isDown ? 'text-rose-400' : 'text-slate-500';
        const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;
        return (
          <div key={a.label} className="flex items-center gap-1.5 flex-shrink-0">
            <span className="text-[7px] text-slate-700 uppercase tracking-widest font-mono">{a.label}</span>
            <Icon className={`w-2.5 h-2.5 ${color}`} />
            <span className={`text-[9px] font-mono font-semibold ${color}`}>{a.value || '—'}</span>
          </div>
        );
      })}

      {/* Narrative */}
      {data?.narrative && (
        <>
          <div className="w-px h-4 bg-slate-800 flex-shrink-0" />
          <div className="flex-shrink-0">
            <span className="text-[8px] px-2 py-0.5 bg-indigo-950/40 border border-indigo-800/40 text-indigo-400 rounded-sm font-mono">
              {data.narrative}
            </span>
          </div>
        </>
      )}

      {/* Desk note */}
      {data?.desk_note && (
        <div className="text-[9px] text-slate-600 font-mono ml-auto max-w-xs truncate hidden xl:block">
          {data.desk_note}
        </div>
      )}
    </div>
  );
}