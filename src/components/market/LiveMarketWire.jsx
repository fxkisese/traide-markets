import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { format } from 'date-fns';
import { Zap, TrendingUp, TrendingDown, Globe, Clock, AlertCircle } from 'lucide-react';

const CATEGORIES = ['All', 'Macro', 'Forex', 'Commodities', 'Stocks', 'Indices', 'Crypto', 'Central Bank', 'Geopolitical', 'Earnings', 'Energy', 'Bonds'];

const URGENCY_CFG = {
  critical: { badge: 'bg-rose-950/30 border-rose-800/40 text-rose-400', icon: AlertCircle },
  high: { badge: 'bg-amber-950/30 border-amber-800/40 text-amber-400', icon: Zap },
  medium: { badge: 'bg-blue-950/30 border-blue-800/40 text-blue-400', icon: Clock },
  low: { badge: 'bg-slate-800/40 border-slate-700/40 text-slate-500', icon: Clock },
};

export default function LiveMarketWire({ compact = false, maxStories = 8 }) {
  const [category, setCategory] = useState('All');
  const [expanded, setExpanded] = useState(null);

  const { data: stories = [], isLoading } = useQuery({
    queryKey: ['market-wire', category],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `You are a Bloomberg/Reuters-grade market wire service. Current time: ${new Date().toISOString()}

Generate ${maxStories} real-time market stories${category !== 'All' ? ` focused on ${category}` : ''}.

Coverage must include:
- Forex (major pairs, central bank moves)
- Commodities (gold, oil, metals)
- Stocks (major earnings, sector moves)
- Indices (equity market trends)
- Crypto (BTC, ETH moves)
- Bonds (yields, treasury moves)
- Macro (GDP, CPI, NFP, Fed, ECB)
- Geopolitical (conflicts, trade, sanctions)
- Energy (crude, nat gas, OPEC)

For each story provide:
- headline (concise, specific)
- category (Macro/Forex/Commodities/Stocks/Indices/Crypto/Central Bank/Geopolitical/Earnings/Energy/Bonds)
- affected_assets (array of tickers/symbols)
- urgency (critical/high/medium/low)
- sentiment (bullish/bearish/neutral)
- timestamp (ISO string, recent)
- summary (2-3 sentences)
- why_it_matters (1 sentence)
- next_watch (what to monitor next)
- confidence (high/medium/low)

CRITICAL RULES:
- Use real, current market context when possible
- Prioritize market-moving stories
- Be specific with asset tickers
- Avoid weak filler content
- If no major events, show top movers + next macro events + active narrative
- No fabricated confidence — mark uncertain data as low confidence

Return JSON with "stories" array.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            stories: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  category: { type: 'string' },
                  affected_assets: { type: 'array', items: { type: 'string' } },
                  urgency: { type: 'string', enum: ['critical','high','medium','low'] },
                  sentiment: { type: 'string', enum: ['bullish','bearish','neutral'] },
                  timestamp: { type: 'string' },
                  summary: { type: 'string' },
                  why_it_matters: { type: 'string' },
                  next_watch: { type: 'string' },
                  confidence: { type: 'string', enum: ['high','medium','low'] },
                },
              },
            },
          },
        },
      });
      return result.stories || [];
    },
    refetchInterval: 120000,
    staleTime: 90000,
  });

  const filtered = category === 'All' ? stories : stories.filter(s => s.category === category);

  return (
    <div className="space-y-3">
      {/* Category filter */}
      {!compact && (
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map(c => (
            <button key={c} onClick={() => setCategory(c)}
              className={`text-[9px] px-2 py-1 border rounded-sm transition-all ${
                category === c ? 'border-blue-500/60 bg-blue-950/20 text-blue-400' : 'border-slate-800 text-slate-600 hover:text-slate-400'
              }`}>
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Stories */}
      {isLoading ? (
        <div className="text-center py-6 text-[10px] text-slate-700 animate-pulse">Loading market wire…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-6 text-[10px] text-slate-700">No stories in this category</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((story, i) => {
            const urg = URGENCY_CFG[story.urgency] || URGENCY_CFG.low;
            const Icon = urg.icon;
            const isExpanded = expanded === i;
            const sentIcon = story.sentiment === 'bullish' ? TrendingUp : story.sentiment === 'bearish' ? TrendingDown : Globe;

            return (
              <div key={i} className="p-3 bg-slate-900/30 border border-slate-800/40 rounded-sm hover:border-slate-700/60 transition-all">
                <div className="flex items-start gap-2.5">
                  <Icon className={`w-3 h-3 flex-shrink-0 mt-0.5 ${story.urgency === 'critical' ? 'text-rose-400' : story.urgency === 'high' ? 'text-amber-400' : 'text-slate-600'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className={`text-[8px] font-mono px-1.5 py-0.5 border rounded-sm ${urg.badge}`}>{story.category}</span>
                      <span className="text-[7px] text-slate-700 font-mono">{story.timestamp ? format(new Date(story.timestamp), 'HH:mm') : '—'}</span>
                      {story.confidence && (
                        <span className={`text-[7px] font-mono px-1 py-0.5 rounded-sm ${story.confidence === 'high' ? 'text-emerald-600' : story.confidence === 'medium' ? 'text-amber-600' : 'text-slate-700'}`}>
                          {story.confidence} conf
                        </span>
                      )}
                    </div>
                    <h3 className="text-[11px] font-semibold text-slate-300 leading-snug mb-1.5">{story.headline}</h3>
                    {!compact && (
                      <>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {story.affected_assets?.slice(0, 5).map(asset => (
                            <span key={asset} className="text-[8px] font-mono px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-500 rounded-sm">{asset}</span>
                          ))}
                          {React.createElement(sentIcon, { className: `w-2.5 h-2.5 ${story.sentiment === 'bullish' ? 'text-emerald-500' : story.sentiment === 'bearish' ? 'text-rose-500' : 'text-slate-600'}` })}
                        </div>
                        {isExpanded && (
                          <div className="space-y-2 pt-2 border-t border-slate-800/40">
                            <p className="text-[10px] text-slate-400 leading-relaxed">{story.summary}</p>
                            {story.why_it_matters && (
                              <div className="p-2 bg-blue-950/10 border border-blue-800/20 rounded-sm">
                                <div className="text-[8px] text-blue-700 uppercase tracking-widest mb-0.5">Why It Matters</div>
                                <p className="text-[9px] text-blue-400 leading-relaxed">{story.why_it_matters}</p>
                              </div>
                            )}
                            {story.next_watch && (
                              <div className="p-2 bg-slate-900/60 border border-slate-800/40 rounded-sm">
                                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Next Watch</div>
                                <p className="text-[9px] text-slate-500 leading-relaxed">{story.next_watch}</p>
                              </div>
                            )}
                          </div>
                        )}
                        <button onClick={() => setExpanded(isExpanded ? null : i)}
                          className="text-[8px] text-blue-500 hover:text-blue-400 mt-1.5 transition-colors">
                          {isExpanded ? 'Hide details' : 'Show more'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}