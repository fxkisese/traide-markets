import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Flame, Zap, RefreshCw, Eye, EyeOff } from 'lucide-react';

export default function MarketMoversPanel({ onSelectPair }) {
  const [movers, setMovers] = useState({
    gainers: [],
    losers: [],
    mostActive: [],
  });
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('gainers');
  const [showValues, setShowValues] = useState(true);

  useEffect(() => {
    fetchMovers();
    const interval = setInterval(fetchMovers, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchMovers = async () => {
    setLoading(true);
    try {
      // In real implementation, this would fetch from an API
      setMovers({
        gainers: [
          { symbol: 'AUDNZD', change: 2.34, change_24h: 2.34, volume: '450B', price: 1.1245 },
          { symbol: 'GBPJPY', change: 1.87, change_24h: 1.87, volume: '620B', price: 158.24 },
          { symbol: 'EURCAD', change: 1.56, change_24h: 1.56, volume: '380B', price: 1.4756 },
          { symbol: 'NZDJPY', change: 1.23, change_24h: 1.23, volume: '290B', price: 91.08 },
          { symbol: 'EURGBP', change: 0.98, change_24h: 0.98, volume: '1.2T', price: 0.8564 },
        ],
        losers: [
          { symbol: 'USDJPY', change: -1.45, change_24h: -1.45, volume: '1.5T', price: 149.25 },
          { symbol: 'NZDUSD', change: -0.92, change_24h: -0.92, volume: '600B', price: 0.6095 },
          { symbol: 'GBPUSD', change: -0.67, change_24h: -0.67, volume: '850B', price: 1.2648 },
          { symbol: 'AUDUSD', change: -0.54, change_24h: -0.54, volume: '700B', price: 0.6540 },
          { symbol: 'EURUSD', change: -0.31, change_24h: -0.31, volume: '2.3T', price: 1.0842 },
        ],
        mostActive: [
          { symbol: 'EURUSD', volume: '2.3T', price: 1.0842, change: 0.12 },
          { symbol: 'USDJPY', volume: '1.5T', price: 149.25, change: 0.45 },
          { symbol: 'EURGBP', volume: '1.2T', price: 0.8564, change: 0.08 },
          { symbol: 'GBPUSD', volume: '850B', price: 1.2648, change: -0.12 },
          { symbol: 'AUDUSD', volume: '700B', price: 0.6540, change: 0.22 },
        ],
      });
    } catch (err) {
      console.error('Error fetching movers:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderMoverItem = (item, index) => (
    <div
      key={`${item.symbol}-${index}`}
      onClick={() => onSelectPair?.(item.symbol)}
      className="flex items-center justify-between p-2 bg-slate-900/30 border border-slate-800 rounded hover:border-slate-700 hover:bg-slate-900/50 cursor-pointer transition-colors group"
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <span className="text-[11px] font-bold text-slate-200 min-w-fit">{item.symbol}</span>
        <div className="text-[9px] text-slate-600 truncate">{showValues && `${item.volume || item.price?.toFixed(4)}`}</div>
      </div>
      <div className={`flex items-center gap-1 font-semibold text-xs flex-shrink-0 ${item.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
        {item.change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        <span className="font-mono min-w-fit">{item.change >= 0 ? '+' : ''}{item.change.toFixed(2)}%</span>
      </div>
    </div>
  );

  const tabs = [
    { id: 'gainers', label: 'Top Gainers', icon: TrendingUp, color: 'text-emerald-400' },
    { id: 'losers', label: 'Top Losers', icon: TrendingDown, color: 'text-rose-400' },
    { id: 'active', label: 'Most Active', icon: Zap, color: 'text-amber-400' },
  ];

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Market Movers</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowValues(!showValues)}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
            title={showValues ? 'Hide values' : 'Show values'}
          >
            {showValues ? <Eye className="w-3 h-3 text-slate-500" /> : <EyeOff className="w-3 h-3 text-slate-600" />}
          </button>
          <button
            onClick={fetchMovers}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
            disabled={loading}
          >
            <RefreshCw className={`w-3 h-3 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-2 pt-2 border-b border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide rounded-t border-b-2 transition-colors ${
                activeTab === tab.id
                  ? `${tab.color} border-current bg-slate-900/40`
                  : 'text-slate-500 border-transparent hover:text-slate-400'
              }`}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-8 bg-slate-900/30 rounded animate-pulse" />
            ))}
          </div>
        ) : activeTab === 'gainers' ? (
          movers.gainers.map((item, idx) => renderMoverItem(item, idx))
        ) : activeTab === 'losers' ? (
          movers.losers.map((item, idx) => renderMoverItem(item, idx))
        ) : (
          movers.mostActive.map((item, idx) => renderMoverItem(item, idx))
        )}
      </div>
    </div>
  );
}
