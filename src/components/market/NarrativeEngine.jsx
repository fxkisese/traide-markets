import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { RefreshCw, ChevronRight, Activity } from 'lucide-react';

const MOMENTUM_CONFIG = {
  Emerging:     { color: 'text-blue-400',    bar: 'bg-blue-500',    width: '20%' },
  Strengthening:{ color: 'text-emerald-400', bar: 'bg-emerald-500', width: '50%' },
  Dominant:     { color: 'text-amber-400',   bar: 'bg-amber-500',   width: '85%' },
  Weakening:    { color: 'text-orange-400',  bar: 'bg-orange-500',  width: '40%' },
  Fading:       { color: 'text-slate-500',   bar: 'bg-slate-600',   width: '15%' },
};

const CONFIDENCE_COLORS = {
  High:   'text-emerald-400',
  Medium: 'text-amber-400',
  Low:    'text-rose-400',
};

function NarrativeCard({ narrative, expanded, onToggle }) {
  const momentum = MOMENTUM_CONFIG[narrative.momentum] || MOMENTUM_CONFIG.Emerging;
  const confidenceColor = CONFIDENCE_COLORS[narrative.confidence] || 'text-slate-400';

  return (
    <div className="border border-slate-800/60 rounded-sm bg-slate-900/30 transition-all">
      <button onClick={onToggle} className="w-full flex items-start gap-3 p-3 text-left">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className={`text-[8px] font-mono font-bold ${momentum.color}`}>{narrative.momentum}</span>
            <span className={`text-[8px] font-mono ${confidenceColor}`}>{narrative.confidence} Conf.</span>
            {narrative.sentiment && (
              <span className={`text-[7px] px-1.5 py-0.5 rounded-sm font-mono border ${
                narrative.sentiment === 'Bearish' ? 'bg-rose-950/30 text-rose-400 border-rose-800/30' :
                narrative.sentiment === 'Bullish' ? 'bg-emerald-950/30 text-emerald-400 border-emerald-800/30' :
                'bg-slate-800/40 text-slate-500 border-slate-700/30'
              }`}>{narrative.sentiment}</span>
            )}
          </div>

          <div className="text-[11px] font-semibold text-white leading-snug mb-2">{narrative.title}</div>

          {/* Momentum bar */}
          <div className="h-0.5 bg-slate-800 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${momentum.bar}`} style={{ width: momentum.width }} />
          </div>
        </div>
        <ChevronRight className={`w-3 h-3 text-slate-700 flex-shrink-0 mt-1 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-slate-800/40 space-y-3">

          {/* Key Drivers */}
          {narrative.key_drivers?.length > 0 && (
            <div>
              <div className="text-[7px] text-slate-700 uppercase tracking-widest mb-1.5">Key Drivers</div>
              <div className="space-y-1">
                {narrative.key_drivers.map((d, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-slate-700 flex-shrink-0 mt-1.5" />
                    <span className="text-[9px] text-slate-500 leading-relaxed">{d}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Affected Markets */}
          {narrative.affected_markets?.length > 0 && (
            <div>
              <div className="text-[7px] text-slate-700 uppercase tracking-widest mb-1.5">Affected Markets</div>
              <div className="flex flex-wrap gap-1">
                {narrative.affected_markets.map((m, i) => (
                  <span key={i} className="text-[8px] px-1.5 py-0.5 bg-slate-800/60 border border-slate-700/40 text-slate-400 rounded-sm">{m}</span>
                ))}
              </div>
            </div>
          )}

          {/* Next Catalysts */}
          {narrative.next_catalysts?.length > 0 && (
            <div className="p-2 bg-indigo-950/10 border border-indigo-900/20 rounded-sm">
              <div className="text-[7px] text-indigo-600 uppercase tracking-widest mb-1">Next Watch</div>
              <div className="space-y-0.5">
                {narrative.next_catalysts.map((c, i) => (
                  <div key={i} className="text-[9px] text-indigo-400/70">{c}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function NarrativeEngine({ compact = false }) {
  const [expandedIdx, setExpandedIdx] = useState(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['narrative-engine'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are the Traide Market Narrative Intelligence Engine. Current UTC: ${new Date().toISOString()}

Analyze macro markets RIGHT NOW and detect the dominant narratives that are currently driving price action.

Narratives are the underlying themes that explain WHY markets are moving (not what is moving).

Examples of narratives: "Higher-for-Longer Interest Rates", "Inflation Cooling", "AI Investment Boom", "Liquidity Tightening", "Recession Risk", "Banking Stress", "Commodity Supply Shock", "Dollar Strength Cycle", "Soft Landing Thesis", "Consumer Slowdown".

For each active narrative provide:
- Title (concise institutional phrasing)
- Confidence: High / Medium / Low
- Momentum: Emerging / Strengthening / Dominant / Weakening / Fading
- Sentiment: Bullish / Bearish / Neutral
- Key drivers (3-4 bullet points of real data/events supporting this narrative)
- Affected markets (specific asset classes, sectors, or instruments)
- Next catalysts (2-3 upcoming events that will confirm or reject this narrative)

Return exactly 5 active narratives, ordered by dominance/momentum (most dominant first).
Be specific and grounded in real, verifiable market data from right now.`,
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
                  confidence: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                  momentum: { type: 'string', enum: ['Emerging', 'Strengthening', 'Dominant', 'Weakening', 'Fading'] },
                  sentiment: { type: 'string', enum: ['Bullish', 'Bearish', 'Neutral'] },
                  key_drivers: { type: 'array', items: { type: 'string' } },
                  affected_markets: { type: 'array', items: { type: 'string' } },
                  next_catalysts: { type: 'array', items: { type: 'string' } },
                }
              }
            },
            dominant_theme: { type: 'string' },
            overall_risk_tone: { type: 'string', enum: ['Risk-On', 'Risk-Off', 'Mixed'] },
          }
        }
      });
      return res;
    },
    refetchInterval: 20 * 60 * 1000,
    staleTime: 18 * 60 * 1000,
  });

  const narratives = data?.narratives || [];

  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-slate-600" />
          <div>
            <div className="text-[9px] text-slate-600 uppercase tracking-widest font-semibold">Narrative Engine</div>
            {data?.dominant_theme && !compact && (
              <div className="text-[8px] text-slate-700 mt-0.5">Lead: {data.dominant_theme}</div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data?.overall_risk_tone && (
            <span className={`text-[7px] px-1.5 py-0.5 border rounded-sm font-mono ${
              data.overall_risk_tone === 'Risk-On' ? 'bg-emerald-950/30 text-emerald-400 border-emerald-800/30' :
              data.overall_risk_tone === 'Risk-Off' ? 'bg-rose-950/30 text-rose-400 border-rose-800/30' :
              'bg-amber-950/30 text-amber-400 border-amber-800/30'
            }`}>{data.overall_risk_tone}</span>
          )}
          <button onClick={() => refetch()} disabled={isFetching}
            className="p-1 text-slate-800 hover:text-slate-600 transition-colors">
            <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-6 text-center">
          <div className="text-[8px] text-slate-800 uppercase tracking-widest animate-pulse">Detecting narratives…</div>
        </div>
      ) : narratives.length === 0 ? (
        <div className="py-6 text-center text-[9px] text-slate-700">No active narratives detected</div>
      ) : (
        <div className="space-y-1.5">
          {(compact ? narratives.slice(0, 3) : narratives).map((n, i) => (
            <NarrativeCard
              key={i}
              narrative={n}
              expanded={expandedIdx === i}
              onToggle={() => setExpandedIdx(expandedIdx === i ? null : i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}