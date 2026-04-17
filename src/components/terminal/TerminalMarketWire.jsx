import React, { useState, useEffect } from 'react';
import { Radio, TrendingUp, TrendingDown, Globe, RefreshCw, Zap, Filter } from 'lucide-react';

export default function TerminalMarketWire({ onSelectNews } = {}) {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all'); // all, high-impact, forex, stocks, crypto
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [filter]);

  const fetchNews = async () => {
    setLoading(true);
    try {
      setNews([
        {
          id: 1,
          title: 'Fed Powell Speech on Interest Rates Today',
          impact: 'high',
          asset: 'EURUSD, GBPUSD, Stocks',
          time: '2 minutes ago',
          sentiment: 'bullish',
          category: 'forex',
          source: 'Economic Calendar',
        },
        {
          id: 2,
          title: 'ECB to Hold Emergency Meeting on Inflation',
          impact: 'high',
          asset: 'EURUSD, EURGBP',
          time: '15 minutes ago',
          sentiment: 'bearish',
          category: 'forex',
          source: 'Reuters',
        },
        {
          id: 3,
          title: 'NVIDIA Earnings Beat Expectations - Stock Rallies',
          impact: 'high',
          asset: 'NVDA, NASDAQ',
          time: '1 hour ago',
          sentiment: 'bullish',
          category: 'stocks',
          source: 'MarketWatch',
        },
        {
          id: 4,
          title: 'Bitcoin Breaks Above $65,000 Resistance',
          impact: 'medium',
          asset: 'BTC, Crypto',
          time: '3 hours ago',
          sentiment: 'bullish',
          category: 'crypto',
          source: 'CoinGecko',
        },
        {
          id: 5,
          title: 'China Stimulus Package Announced - Markets React',
          impact: 'high',
          asset: 'Crude Oil, Commodity Index',
          time: '4 hours ago',
          sentiment: 'mixed',
          category: 'macro',
          source: 'Bloomberg',
        },
        {
          id: 6,
          title: 'Bank of England Leaves Rates Unchanged',
          impact: 'medium',
          asset: 'GBPUSD, UK Stocks',
          time: '5 hours ago',
          sentiment: 'neutral',
          category: 'forex',
          source: 'Official Release',
        },
      ]);
    } catch (err) {
      console.error('Error fetching news:', err);
    } finally {
      setLoading(false);
    }
  };

  const getImpactColor = (impact) => {
    switch (impact) {
      case 'high':
        return 'text-rose-400 bg-rose-950/20';
      case 'medium':
        return 'text-amber-400 bg-amber-950/20';
      case 'low':
        return 'text-emerald-400 bg-emerald-950/20';
      default:
        return 'text-slate-400 bg-slate-800/20';
    }
  };

  const getSentimentIcon = (sentiment) => {
    switch (sentiment) {
      case 'bullish':
        return <TrendingUp className="w-3 h-3 text-emerald-400" />;
      case 'bearish':
        return <TrendingDown className="w-3 h-3 text-rose-400" />;
      case 'mixed':
        return <Zap className="w-3 h-3 text-amber-400" />;
      default:
        return <Radio className="w-3 h-3 text-slate-500" />;
    }
  };

  const filteredNews = news.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'high-impact') return item.impact === 'high';
    return item.category === filter;
  });

  const filters = [
    { id: 'all', label: 'All News' },
    { id: 'high-impact', label: 'High Impact' },
    { id: 'forex', label: 'Forex' },
    { id: 'stocks', label: 'Stocks' },
    { id: 'crypto', label: 'Crypto' },
  ];

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-slate-400 animate-pulse" />
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Market Wire</h3>
          <span className="text-[10px] text-slate-600">● LIVE</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
          >
            <Filter className="w-3 h-3 text-slate-500" />
          </button>
          <button
            onClick={fetchNews}
            disabled={loading}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
          >
            <RefreshCw className={`w-3 h-3 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="px-2 py-2 border-b border-slate-800 bg-slate-900/20 flex flex-wrap gap-1">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2 py-1 text-[10px] font-semibold uppercase rounded transition-colors ${
                filter === f.id
                  ? 'bg-blue-900 text-blue-300 border border-blue-700'
                  : 'bg-slate-800/50 text-slate-400 hover:text-slate-300 border border-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* News List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-2 space-y-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 bg-slate-900/40 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredNews.length > 0 ? (
          filteredNews.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectNews?.(item)}
              className="px-3 py-2 border-b border-slate-800/50 hover:bg-slate-900/40 cursor-pointer transition-colors group"
            >
              <div className="flex items-start gap-2">
                {getSentimentIcon(item.sentiment)}
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-slate-200 group-hover:text-slate-100 transition-colors line-clamp-2">
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${getImpactColor(item.impact)}`}>
                      {item.impact} Impact
                    </span>
                    <span className="text-[9px] text-slate-600">{item.source}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[10px] text-slate-500">Affects:</span>
                    <span className="text-[10px] text-slate-400 font-mono">{item.asset}</span>
                  </div>
                </div>
                <div className="flex-shrink-0 text-[9px] text-slate-600 whitespace-nowrap">
                  {item.time}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-center h-full text-slate-600 text-xs">
            No news matching this filter
          </div>
        )}
      </div>
    </div>
  );
}
