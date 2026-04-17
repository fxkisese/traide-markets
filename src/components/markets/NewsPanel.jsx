import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { AlertCircle } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const TABS = ['Top Stories', 'Macro', 'Equities', 'Forex', 'Commodities', 'Crypto'];
const URGENCY_COLORS = { high: 'border-rose-500/60 text-rose-400', medium: 'border-amber-500/60 text-amber-400', low: 'border-slate-700 text-slate-600' };
const SOURCE_TIER = { Bloomberg: 1, Reuters: 1, WSJ: 1, FT: 1, CNBC: 1, MarketWatch: 2, Benzinga: 2, 'Yahoo Finance': 2 };

export default function NewsPanel() {
  const [activeTab, setActiveTab] = useState('Top Stories');

  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['institutional-news', activeTab],
    queryFn: async () => {
      const topicMap = {
        'Top Stories': 'most impactful cross-market financial news including equities, macro, rates, and geopolitics',
        'Macro': 'central banks, inflation, interest rates, GDP, employment, bond yields, Fed, ECB, and macroeconomic policy',
        'Equities': 'stock market news, earnings reports, analyst upgrades/downgrades, M&A, corporate guidance',
        'Forex': 'currency markets, central bank decisions, inflation data impact on currencies, DXY, major pairs',
        'Commodities': 'oil, gold, silver, natural gas, agricultural commodities, OPEC, supply/demand',
        'Crypto': 'Bitcoin, Ethereum, crypto regulation, ETF flows, DeFi, institutional adoption',
      };

      const res = await InvokeLLM({
        prompt: `You are a senior financial editor at a top institutional outlet (Bloomberg/Reuters level). Generate 5 high-quality, deduplicated market-moving news stories for: ${topicMap[activeTab]}

Today: ${new Date().toISOString().split('T')[0]}

For each story provide:
- headline: sharp, factual, institutional-quality headline (no clickbait)
- source: most authoritative source that would cover this (Bloomberg, Reuters, WSJ, FT, CNBC, MarketWatch, or Benzinga)
- time_ago: e.g. "2h ago", "45m ago", "4h ago"
- summary: 2-sentence institutional summary
- why_it_matters: 1-sentence market impact statement
- affected_assets: array of 2-4 affected tickers/assets
- urgency: "high", "medium", or "low"
- category_tags: array of 2-3 tags from: [Macro, Central Bank, Inflation, Rates, Jobs, Yields, Equities, Earnings, Guidance, M&A, Forex, Commodities, Oil, Gold, Crypto, Geopolitical, Risk-On, Risk-Off]
- next_watch: brief next event or data point to monitor related to this story

Apply editorial deduplication — do not show overlapping stories. Rank by market impact. Use Bloomberg/Reuters factual tone. No drama or hype.`,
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
                  source: { type: 'string' },
                  time_ago: { type: 'string' },
                  summary: { type: 'string' },
                  why_it_matters: { type: 'string' },
                  affected_assets: { type: 'array', items: { type: 'string' } },
                  urgency: { type: 'string' },
                  category_tags: { type: 'array', items: { type: 'string' } },
                  next_watch: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res.stories || [];
    },
    staleTime: 8 * 60 * 1000,
  });

  const stories = data || [];

  return (
    <IntegrationGate error={error}>
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="border-b border-slate-800/60">
          <div className="flex items-center justify-between px-5 pt-3">
            <span className="text-[10px] font-semibold text-white uppercase tracking-widest">Financial News</span>
            <button onClick={() => refetch()} className="text-[9px] text-slate-600 hover:text-slate-400 transition-colors">Refresh</button>
          </div>
          <div className="flex gap-0 overflow-x-auto px-5 mt-2">
            {TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-3 py-2 text-[10px] whitespace-nowrap border-b-2 transition-all ${
                  activeTab === tab
                    ? 'border-blue-500 text-white'
                    : 'border-transparent text-slate-600 hover:text-slate-400'
                }`}>
                {tab}
              </button>
            ))}
          </div>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-5">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="animate-pulse space-y-2">
                <div className="h-3 bg-slate-800 rounded w-4/5" />
                <div className="h-2.5 bg-slate-800/60 rounded w-full" />
                <div className="h-2 bg-slate-800/40 rounded w-3/5" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/40">
            {stories.map((story, i) => {
              const tier = SOURCE_TIER[story.source] || 2;
              return (
                <div key={i} className="px-5 py-4 hover:bg-slate-800/10 transition-colors">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[8px] font-semibold px-1.5 py-0.5 rounded-sm border ${
                      tier === 1 ? 'border-blue-800/40 bg-blue-900/20 text-blue-400' : 'border-slate-800 bg-slate-800/40 text-slate-500'
                    }`}>
                      {story.source}
                    </span>
                    <span className="text-[8px] text-slate-700">{story.time_ago}</span>
                    <div className={`ml-auto flex items-center gap-1 text-[8px] border rounded-sm px-1.5 py-0.5 ${URGENCY_COLORS[story.urgency] || URGENCY_COLORS.low}`}>
                      {story.urgency === 'high' && <AlertCircle className="w-2.5 h-2.5" />}
                      {story.urgency}
                    </div>
                  </div>
                  <h3 className="text-[12px] font-semibold text-white leading-tight mb-2 hover:text-blue-300 transition-colors cursor-pointer">
                    {story.headline}
                  </h3>
                  <p className="text-[10px] text-slate-500 leading-relaxed mb-3">{story.summary}</p>
                  <div className="mb-3 pl-3 border-l-2 border-amber-600/40">
                    <span className="text-[8px] text-slate-700 uppercase tracking-widest">Why it matters · </span>
                    <span className="text-[9px] text-slate-400">{story.why_it_matters}</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex flex-wrap gap-1">
                      {story.category_tags?.slice(0, 3).map((tag, j) => (
                        <span key={j} className="text-[8px] px-1.5 py-0.5 bg-slate-800/60 text-slate-600 rounded-sm border border-slate-800">{tag}</span>
                      ))}
                    </div>
                    {story.affected_assets?.length > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="text-[8px] text-slate-700">Affects:</span>
                        <div className="flex gap-1">
                          {story.affected_assets.slice(0, 3).map((a, j) => (
                            <span key={j} className="text-[8px] px-1.5 py-0.5 bg-slate-900 text-blue-400 border border-blue-900/40 rounded-sm font-mono">{a}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {story.next_watch && (
                      <div className="ml-auto text-right">
                        <span className="text-[8px] text-slate-700">Watch → </span>
                        <span className="text-[8px] text-slate-500">{story.next_watch}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </IntegrationGate>
  );
}