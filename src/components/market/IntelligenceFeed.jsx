import React, { useState, useEffect } from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle, Clock, TrendingUp, TrendingDown,
  RefreshCw, Activity,
  ChevronRight, ArrowUp, ArrowDown, Minus
} from 'lucide-react';

// ─── Constants ───────────────────────────────────────────────────────────────

const URGENCY_CONFIG = {
  Critical: { dot: 'bg-rose-500', border: 'border-rose-800/60', bg: 'bg-rose-950/10', text: 'text-rose-400', badge: 'bg-rose-950/50 text-rose-400 border-rose-800/40' },
  High:     { dot: 'bg-orange-500', border: 'border-orange-800/60', bg: 'bg-orange-950/10', text: 'text-orange-400', badge: 'bg-orange-950/50 text-orange-400 border-orange-800/40' },
  Medium:   { dot: 'bg-amber-500', border: 'border-amber-800/60', bg: '', text: 'text-amber-400', badge: 'bg-amber-950/50 text-amber-400 border-amber-800/40' },
  Low:      { dot: 'bg-slate-600', border: 'border-slate-800/60', bg: '', text: 'text-slate-500', badge: 'bg-slate-800/60 text-slate-500 border-slate-700/40' },
};

const SENTIMENT_CONFIG = {
  Bullish:            { color: 'text-emerald-400', icon: ArrowUp },
  Bearish:            { color: 'text-rose-400', icon: ArrowDown },
  Neutral:            { color: 'text-slate-400', icon: Minus },
  'Risk-On':          { color: 'text-emerald-400', icon: TrendingUp },
  'Risk-Off':         { color: 'text-rose-400', icon: TrendingDown },
  'Volatility Positive': { color: 'text-amber-400', icon: Activity },
};

const CATEGORY_COLORS = {
  Macro: 'bg-blue-950/50 text-blue-400 border-blue-800/40',
  Micro: 'bg-purple-950/50 text-purple-400 border-purple-800/40',
  'Cross-Market': 'bg-violet-950/50 text-violet-400 border-violet-800/40',
};

const CONFIDENCE_COLORS = {
  High: 'text-emerald-400',
  Medium: 'text-amber-400',
  Low: 'text-rose-400',
};

const SOURCE_COLORS = {
  'Top-tier': 'text-emerald-400',
  Official: 'text-blue-400',
  Corporate: 'text-purple-400',
  Secondary: 'text-amber-400',
  Unverified: 'text-rose-400',
};

// ─── Story Card ───────────────────────────────────────────────────────────────

function StoryCard({ story, expanded, onToggle }) {
  const urgency = URGENCY_CONFIG[story.urgency_level] || URGENCY_CONFIG.Low;
  const sentiment = SENTIMENT_CONFIG[story.sentiment] || SENTIMENT_CONFIG.Neutral;
  const SentIcon = sentiment.icon;

  return (
    <div className={`border ${urgency.border} ${urgency.bg} rounded-sm transition-all`}>
      {/* Header */}
      <button onClick={onToggle} className="w-full text-left p-4">
        <div className="flex items-start gap-3">
          {/* Urgency dot */}
          <div className="flex flex-col items-center gap-1 flex-shrink-0 pt-0.5">
            <span className={`w-2 h-2 rounded-full ${urgency.dot} ${story.urgency_level === 'Critical' || story.urgency_level === 'High' ? 'animate-pulse' : ''}`} />
          </div>

          <div className="flex-1 min-w-0">
            {/* Meta row */}
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className={`text-[8px] px-1.5 py-0.5 border rounded-sm font-mono ${CATEGORY_COLORS[story.category] || 'bg-slate-800/60 text-slate-500 border-slate-700/40'}`}>
                {story.category}
              </span>
              {story.subcategory && (
                <span className="text-[8px] px-1.5 py-0.5 bg-slate-800/60 text-slate-500 border border-slate-700/40 rounded-sm font-mono">
                  {story.subcategory}
                </span>
              )}
              <span className={`text-[8px] px-1.5 py-0.5 border rounded-sm font-mono ${urgency.badge}`}>
                {story.urgency_level}
              </span>
              {story.surprise && story.surprise !== 'N/A' && (
                <span className={`text-[8px] px-1.5 py-0.5 border rounded-sm font-mono ${
                  story.surprise === 'Positive Surprise' ? 'bg-emerald-950/50 text-emerald-400 border-emerald-800/40' :
                  story.surprise === 'Negative Surprise' ? 'bg-rose-950/50 text-rose-400 border-rose-800/40' :
                  'bg-slate-800/60 text-slate-500 border-slate-700/40'
                }`}>{story.surprise}</span>
              )}
              {story.narrative_tag && (
                <span className="text-[8px] px-1.5 py-0.5 bg-indigo-950/50 text-indigo-400 border border-indigo-800/40 rounded-sm font-mono">
                  {story.narrative_tag}
                </span>
              )}
              {story.is_breaking && (
                <span className="text-[8px] px-1.5 py-0.5 bg-rose-600/20 text-rose-300 border border-rose-600/40 rounded-sm font-mono animate-pulse">
                  BREAKING
                </span>
              )}
            </div>

            {/* Headline */}
            <div className="text-[13px] font-semibold text-white leading-snug mb-2 pr-8">
              {story.headline}
            </div>

            {/* Summary preview */}
            {!expanded && (
              <p className="text-[10px] text-slate-500 leading-relaxed line-clamp-2">
                {story.summary}
              </p>
            )}

            {/* Footer row */}
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <div className={`flex items-center gap-1 ${sentiment.color}`}>
                <SentIcon className="w-2.5 h-2.5" />
                <span className="text-[9px] font-mono">{story.sentiment}</span>
              </div>
              <span className={`text-[9px] font-mono ${CONFIDENCE_COLORS[story.confidence_level] || 'text-slate-500'}`}>
                {story.confidence_level} Confidence
              </span>
              <span className={`text-[9px] font-mono ${SOURCE_COLORS[story.source_quality] || 'text-slate-500'}`}>
                {story.source_quality}
              </span>
              <span className="text-[9px] text-slate-700 font-mono ml-auto">
                {story.timestamp}
              </span>
            </div>
          </div>

          <ChevronRight className={`w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-1 transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-800/60 space-y-4">

          {/* Summary */}
          <div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Summary</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{story.summary}</p>
          </div>

          {/* Why it matters */}
          <div>
            <div className="text-[8px] text-amber-700 uppercase tracking-widest mb-1.5">Why It Matters</div>
            <p className="text-[11px] text-amber-200/70 leading-relaxed">{story.why_it_matters}</p>
          </div>

          {/* First / Second Order */}
          {(story.first_order_impact || story.second_order_impact) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {story.first_order_impact && (
                <div className="p-3 bg-slate-900/60 border border-slate-800/60 rounded-sm">
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">1st Order Impact</div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{story.first_order_impact}</p>
                </div>
              )}
              {story.second_order_impact && (
                <div className="p-3 bg-slate-900/60 border border-slate-800/60 rounded-sm">
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">2nd Order Impact</div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{story.second_order_impact}</p>
                </div>
              )}
            </div>
          )}

          {/* Market Impact Table */}
          {story.market_impact && (
            <div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Market Impact</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {Object.entries(story.market_impact).map(([asset, impact]) => (
                  <div key={asset} className="p-2 bg-slate-900/60 border border-slate-800/60 rounded-sm text-center">
                    <div className="text-[8px] text-slate-700 uppercase mb-1">{asset}</div>
                    <div className={`text-[9px] font-semibold ${
                      impact?.toLowerCase().includes('bullish') || impact?.toLowerCase().includes('up') || impact?.toLowerCase().includes('positive') ? 'text-emerald-400' :
                      impact?.toLowerCase().includes('bearish') || impact?.toLowerCase().includes('down') || impact?.toLowerCase().includes('negative') ? 'text-rose-400' :
                      'text-slate-400'
                    }`}>{impact || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Affected Assets */}
          {story.affected_assets?.length > 0 && (
            <div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Watchlist / Affected Assets</div>
              <div className="flex flex-wrap gap-1.5">
                {story.affected_assets.map(a => (
                  <span key={a} className="text-[9px] px-2 py-0.5 bg-blue-950/30 border border-blue-800/30 text-blue-400 rounded-sm font-mono">{a}</span>
                ))}
              </div>
            </div>
          )}

          {/* Next Watch */}
          {story.next_watch && (
            <div className="p-3 bg-indigo-950/10 border border-indigo-900/30 rounded-sm">
              <div className="text-[8px] text-indigo-500 uppercase tracking-widest mb-1">Next Watch</div>
              <p className="text-[10px] text-indigo-300/80 leading-relaxed">{story.next_watch}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function IntelligenceFeed({
  feedModule = 'breaking',
  userProfile = 'forex',
  watchlist = [],
  compact = false,
  maxStories = 8,
}) {
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [lastFetched, setLastFetched] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const MODULE_PROMPTS = {
    breaking: `Focus on the last 2 hours. Only Critical and High urgency events. Prioritize breaking, fast-moving stories.`,
    macro: `Comprehensive macro overview: rates, inflation, employment, GDP, central banks, bonds, FX policy. Last 24 hours.`,
    corporate: `Corporate news: earnings, guidance revisions, M&A, analyst revisions, layoffs, regulatory actions. Last 24 hours.`,
    watchlist: `Focus specifically on news affecting these assets: ${watchlist.join(', ') || 'major indices and forex pairs'}. Last 48 hours.`,
    morning: `Pre-market morning briefing. What happened overnight? What are the top catalysts for today's session? Economic calendar. Risk tone.`,
    closing: `Closing wrap summary. Key themes of the day, biggest movers, what to watch tomorrow. Narrative shifts.`,
  };

  const PROFILE_CONTEXT = {
    forex: 'User trades forex. Prioritize: central bank decisions, CPI, NFP, GDP, bond yields, DXY, major pairs.',
    stocks: 'User trades equities. Prioritize: earnings, analyst revisions, sector rotation, index levels, VIX.',
    crypto: 'User trades crypto. Prioritize: liquidity conditions, regulation, ETF flows, risk sentiment, BTC/ETH.',
    options: 'User trades options. Prioritize: volatility catalysts, earnings, VIX, implied volatility, gamma events.',
    macro_investing: 'User is a long-term macro investor. Prioritize: fiscal policy, geopolitics, structural trends.',
  };

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['intelligence-feed', feedModule, userProfile, watchlist.join(',')],
    queryFn: async () => {
      const now = new Date();
      const res = await InvokeLLM({
        prompt: `You are the Traide Institutional Market Intelligence Engine — a Bloomberg/Reuters-grade financial news analyst.

Current UTC time: ${now.toISOString()}
Feed module: ${feedModule.toUpperCase()}
User profile: ${PROFILE_CONTEXT[userProfile] || ''}
${MODULE_PROMPTS[feedModule] || ''}

QUALITY RULES:
- Only include verified, market-moving information from: official releases, central bank comms, top-tier journalism, SEC filings, exchange statements
- Never invent or assume data — if something is developing/unconfirmed, label it
- Merge duplicate stories about the same event into ONE story
- Institutional-grade language only
- Each headline must read like a Bloomberg or Reuters wire headline
- Surprise detection: compare data releases to consensus expectations
- Narrative detection: tag stories to active market narratives

Return exactly ${maxStories} stories, ordered by impact score (highest first).`,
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
                  category: { type: 'string', enum: ['Macro', 'Micro', 'Cross-Market'] },
                  subcategory: { type: 'string' },
                  summary: { type: 'string' },
                  why_it_matters: { type: 'string' },
                  first_order_impact: { type: 'string' },
                  second_order_impact: { type: 'string' },
                  market_impact: {
                    type: 'object',
                    properties: {
                      Equities: { type: 'string' },
                      Forex: { type: 'string' },
                      Bonds: { type: 'string' },
                      Commodities: { type: 'string' },
                      Crypto: { type: 'string' },
                    }
                  },
                  affected_assets: { type: 'array', items: { type: 'string' } },
                  urgency_level: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
                  confidence_level: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                  source_quality: { type: 'string', enum: ['Top-tier', 'Official', 'Corporate', 'Secondary', 'Unverified'] },
                  sentiment: { type: 'string', enum: ['Bullish', 'Bearish', 'Neutral', 'Risk-On', 'Risk-Off', 'Volatility Positive'] },
                  surprise: { type: 'string', enum: ['Positive Surprise', 'Negative Surprise', 'In-Line', 'N/A'] },
                  narrative_tag: { type: 'string' },
                  next_watch: { type: 'string' },
                  timestamp: { type: 'string' },
                  impact_score: { type: 'number' },
                  is_breaking: { type: 'boolean' },
                  status: { type: 'string', enum: ['Confirmed', 'Developing', 'Preliminary', 'Awaiting Confirmation'] },
                }
              }
            },
            feed_summary: { type: 'string' },
            market_tone: { type: 'string' },
            top_narrative: { type: 'string' },
          }
        }
      });
      setLastFetched(new Date());
      return res;
    },
    refetchInterval: 5 * 60 * 1000, // 5 minutes
    staleTime: 4 * 60 * 1000,
  });

  const stories = data?.stories || [];

  const filteredStories = stories.filter(s => {
    if (filter === 'critical') return s.urgency_level === 'Critical' || s.urgency_level === 'High';
    if (filter === 'macro') return s.category === 'Macro';
    if (filter === 'micro') return s.category === 'Micro';
    if (filter === 'cross') return s.category === 'Cross-Market';
    return true;
  });

  const criticalCount = stories.filter(s => s.urgency_level === 'Critical').length;
  const highCount = stories.filter(s => s.urgency_level === 'High').length;

  return (
    <div className="flex flex-col h-full">
      {/* Feed Header */}
      {!compact && (
        <div className="flex-shrink-0 flex items-center justify-between mb-3 pb-3 border-b border-slate-800/60">
          <div className="flex items-center gap-3">
            {(criticalCount > 0 || (isFetching && !isLoading)) && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse flex-shrink-0" />
            )}
            <div>
              <div className="text-[8px] text-slate-700 uppercase tracking-widest">{data?.top_narrative && `Narrative: ${data.top_narrative}`}</div>
              <div className="text-[10px] text-slate-500 font-mono">
                {data?.market_tone && <span className={`${data.market_tone?.includes('Bear') || data.market_tone?.includes('Risk-Off') ? 'text-rose-400' : data.market_tone?.includes('Bull') || data.market_tone?.includes('Risk-On') ? 'text-emerald-400' : 'text-amber-400'} mr-2`}>{data.market_tone}</span>}
                {lastFetched && `Updated ${Math.floor((currentTime - lastFetched) / 60000)}m ago`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {criticalCount > 0 && (
              <span className="text-[8px] px-2 py-0.5 bg-rose-950/50 text-rose-400 border border-rose-800/40 rounded-sm font-mono animate-pulse">
                {criticalCount} CRITICAL
              </span>
            )}
            <button onClick={() => refetch()} disabled={isFetching}
              className="p-1.5 border border-slate-800 rounded-sm text-slate-700 hover:text-slate-400 transition-colors">
              <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      {!compact && (
        <div className="flex-shrink-0 flex items-center gap-1.5 mb-3">
          {[
            ['all', 'All'],
            ['critical', 'Critical/High'],
            ['macro', 'Macro'],
            ['micro', 'Micro'],
            ['cross', 'Cross-Market'],
          ].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`px-2.5 py-1 text-[9px] border rounded-sm transition-all font-mono ${
                filter === v ? 'border-slate-600 text-slate-200 bg-slate-800/40' : 'border-slate-800 text-slate-700 hover:text-slate-500'
              }`}>
              {l}
            </button>
          ))}
          <span className="ml-auto text-[9px] text-slate-700 font-mono">{filteredStories.length} stories</span>
        </div>
      )}

      {/* Feed summary */}
      {!compact && data?.feed_summary && (
        <div className="flex-shrink-0 mb-3 p-3 bg-slate-900/40 border border-slate-800/60 rounded-sm">
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Desk Briefing</div>
          <p className="text-[10px] text-slate-400 leading-relaxed">{data.feed_summary}</p>
        </div>
      )}

      {/* Stories */}
      <div className="flex-1 overflow-y-auto space-y-2 [scrollbar-width:thin] [scrollbar-color:#1e293b_transparent]">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="w-5 h-5 border border-slate-800 border-t-blue-500 rounded-full animate-spin" />
            <div className="text-[9px] text-slate-700 uppercase tracking-widest">Sourcing intelligence…</div>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <div className="text-[10px] text-rose-500">Feed unavailable</div>
            <button onClick={() => refetch()} className="text-[9px] text-slate-600 hover:text-slate-400 border border-slate-800 px-3 py-1.5 rounded-sm">
              Retry
            </button>
          </div>
        )}

        {!isLoading && !error && filteredStories.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <Clock className="w-4 h-4 text-slate-700" />
            <div className="text-[10px] text-slate-700">No stories match current filter</div>
          </div>
        )}

        {filteredStories.map((story, i) => (
          <StoryCard
            key={i}
            story={story}
            expanded={expandedId === i}
            onToggle={() => setExpandedId(expandedId === i ? null : i)}
          />
        ))}
      </div>
    </div>
  );
}