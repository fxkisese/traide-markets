import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Eye, MoreVertical, Plus } from 'lucide-react';

export default function LiveMarketGrid({ instruments = [], onSelectInstrument, onAddInstrument }) {
  const [gridData, setGridData] = useState(instruments);
  const [sortBy, setSortBy] = useState('change');
  const [displayMode, setDisplayMode] = useState('grid'); // grid or list

  useEffect(() => {
    // Sort data based on selected criteria
    const sorted = [...gridData].sort((a, b) => {
      switch (sortBy) {
        case 'change':
          return b.change_24h - a.change_24h;
        case 'volume':
          return b.volume - a.volume;
        case 'price':
          return b.price - a.price;
        default:
          return 0;
      }
    });
    setGridData(sorted);
  }, [sortBy, instruments]);

  const defaultInstruments = [
    { symbol: 'EURUSD', price: 1.0842, change_24h: 0.35, volume: '2.3T', high: 1.0865, low: 1.0810 },
    { symbol: 'GBPUSD', price: 1.2648, change_24h: -0.12, volume: '850B', high: 1.2670, low: 1.2630 },
    { symbol: 'USDJPY', price: 149.25, change_24h: 0.45, volume: '1.5T', high: 149.80, low: 148.90 },
    { symbol: 'AUDUSD', price: 0.6540, change_24h: 0.22, volume: '600B', high: 0.6560, low: 0.6520 },
    { symbol: 'NZDUSD', price: 0.6095, change_24h: -0.08, volume: '380B', high: 0.6120, low: 0.6080 },
    { symbol: 'USDCAD', price: 1.3620, change_24h: 0.15, volume: '920B', high: 1.3650, low: 1.3590 },
  ];

  const data = gridData.length > 0 ? gridData : defaultInstruments;

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Market Grid</h3>
          <div className="text-[10px] text-slate-600">({data.length})</div>
        </div>
        <div className="flex items-center gap-1">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-2 py-1 bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded hover:border-slate-700 focus:outline-none"
          >
            <option value="change">By Change</option>
            <option value="volume">By Volume</option>
            <option value="price">By Price</option>
          </select>
          <button
            onClick={() => setDisplayMode(displayMode === 'grid' ? 'list' : 'grid')}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
          >
            <Eye className="w-3 h-3 text-slate-500" />
          </button>
          <button
            onClick={onAddInstrument}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
          >
            <Plus className="w-3 h-3 text-slate-500" />
          </button>
        </div>
      </div>

      {/* Grid */}
      {displayMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
          {data.map((instrument) => (
            <div
              key={instrument.symbol}
              onClick={() => onSelectInstrument?.(instrument.symbol)}
              className="p-2 bg-slate-900/40 border border-slate-800 rounded hover:border-slate-700 hover:bg-slate-900/60 cursor-pointer transition-colors group"
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="text-xs font-bold text-slate-200">{instrument.symbol}</div>
                  <div className="text-[10px] text-slate-600 mt-0.5">Forex</div>
                </div>
                <button className="p-0.5 opacity-0 group-hover:opacity-100 hover:bg-slate-800 rounded transition-all">
                  <MoreVertical className="w-3 h-3 text-slate-600" />
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300">{instrument.price.toFixed(4)}</span>
                  <span className={`text-[11px] font-semibold flex items-center gap-0.5 ${instrument.change_24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {instrument.change_24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {instrument.change_24h >= 0 ? '+' : ''}{instrument.change_24h.toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>H: {instrument.high.toFixed(4)}</span>
                  <span>L: {instrument.low.toFixed(4)}</span>
                </div>
                <div className="text-[10px] text-slate-600">Vol: {instrument.volume}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-1 p-2">
          {data.map((instrument) => (
            <div
              key={instrument.symbol}
              onClick={() => onSelectInstrument?.(instrument.symbol)}
              className="flex items-center justify-between p-2 bg-slate-900/40 border border-slate-800 rounded hover:border-slate-700 hover:bg-slate-900/60 cursor-pointer transition-colors group"
            >
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-200">{instrument.symbol}</div>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono text-slate-300 w-20 text-right">{instrument.price.toFixed(4)}</span>
                <span className={`font-semibold w-16 text-right flex items-center justify-end gap-0.5 ${instrument.change_24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {instrument.change_24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {instrument.change_24h >= 0 ? '+' : ''}{instrument.change_24h.toFixed(2)}%
                </span>
                <button className="p-0.5 opacity-0 group-hover:opacity-100 hover:bg-slate-800 rounded transition-all">
                  <MoreVertical className="w-3 h-3 text-slate-600" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
