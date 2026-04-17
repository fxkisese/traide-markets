import React from 'react';
import GlobalMarketBar from '../components/markets/GlobalMarketBar';
import MarketSearchBar from '../components/markets/MarketSearchBar';
import NewsPanel from '../components/markets/NewsPanel';
import MarketTrendsSidebar from '../components/markets/MarketTrendsSidebar';
import NarrativePanel from '../components/markets/NarrativePanel';
import WatchlistPanel from '../components/markets/WatchlistPanel';
import MacroCalendarPanel from '../components/markets/MacroCalendarPanel';

export default function MarketsInsight() {
  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[9px] text-slate-600 uppercase tracking-[0.25em] mb-0.5">Traide Markets</p>
          <h1 className="text-lg font-semibold text-white tracking-tight">Markets Insight</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-slate-700 font-mono">
            {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[9px] text-emerald-500">Live</span>
        </div>
      </div>

      {/* Global Market Bar */}
      <GlobalMarketBar />

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
        {/* LEFT: Main Column */}
        <div className="space-y-5 min-w-0">
          <MarketSearchBar />
          <NarrativePanel />
          <WatchlistPanel />
          <NewsPanel />
        </div>

        {/* RIGHT: Sidebar */}
        <div className="space-y-5 min-w-0">
          <MarketTrendsSidebar />
          <MacroCalendarPanel />
        </div>
      </div>
    </div>
  );
}