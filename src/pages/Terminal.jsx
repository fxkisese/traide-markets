import React from 'react';
import LiveMarketGrid from '../components/terminal/LiveMarketGrid';
import LiveMarketWire from '../components/market/LiveMarketWire';
import MarketMoversPanel from '../components/terminal/MarketMoversPanel';

export default function TerminalPage() {
  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Terminal</p>
        <h1 className="text-xl font-bold text-white tracking-tight">Market Command Center</h1>
        <p className="text-[10px] text-slate-600 mt-0.5">Live market data · Multi-asset coverage</p>
      </div>

      {/* Live Market Grid */}
      <LiveMarketGrid />

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Market Wire */}
        <div className="lg:col-span-2">
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-3">Live Market Wire</div>
          <LiveMarketWire compact={false} maxStories={8} />
        </div>

        {/* Market Movers */}
        <div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-3">Market Movers</div>
          <MarketMoversPanel />
        </div>
      </div>
    </div>
  );
}