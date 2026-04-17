import React, { useState, useEffect } from 'react';
import { Lightbulb, Zap, TrendingUp, AlertCircle, RefreshCw, Copy, Check } from 'lucide-react';

export default function TerminalInsights({ symbol, timeframe = '1h' }) {
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    if (!symbol) return;
    fetchInsights();
    const interval = setInterval(fetchInsights, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, [symbol, timeframe]);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      setInsights([
        {
          id: 1,
          type: 'breakout',
          title: 'Resistance Breakout',
          description: 'Price has broken above key resistance at 1.0850. Watch for continuation.',
          strength: 'high',
          action: 'BUY above 1.0850, stop loss at 1.0820',
        },
        {
          id: 2,
          type: 'divergence',
          title: 'Bullish Divergence',
          description: 'Price making higher lows while momentum makes lower lows on 1h chart.',
          strength: 'medium',
          action: 'Potential reversal setup, monitor for entry',
        },
        {
          id: 3,
          type: 'momentum',
          title: 'Strong Momentum Uptrend',
          description: 'RSI above 70 with higher highs and higher lows. Strong bullish sentiment.',
          strength: 'high',
          action: 'Consider adding to existing long positions',
        },
        {
          id: 4,
          type: 'support',
          title: 'Support Hold',
          description: '1.0820 support has held 3 times in the last 24 hours.',
          strength: 'medium',
          action: 'Potential bounce area for long trades',
        },
      ]);
    } catch (err) {
      console.error('Error fetching insights:', err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStrengthColor = (strength) => {
    switch (strength) {
      case 'high':
        return 'text-emerald-400 bg-emerald-950/30 border-emerald-900/50';
      case 'medium':
        return 'text-amber-400 bg-amber-950/30 border-amber-900/50';
      case 'low':
        return 'text-slate-400 bg-slate-800/30 border-slate-700/50';
      default:
        return 'text-slate-400 bg-slate-800/30 border-slate-700/50';
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'breakout':
        return <Zap className="w-3 h-3" />;
      case 'divergence':
        return <AlertCircle className="w-3 h-3" />;
      case 'momentum':
        return <TrendingUp className="w-3 h-3" />;
      default:
        return <Lightbulb className="w-3 h-3" />;
    }
  };

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Insights</h3>
          <span className="text-[10px] text-slate-600">{symbol} {timeframe}</span>
        </div>
        <button
          onClick={fetchInsights}
          disabled={loading}
          className="p-1 hover:bg-slate-800 rounded transition-colors"
        >
          <RefreshCw className={`w-3 h-3 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Insights List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {loading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-24 bg-slate-900/40 rounded animate-pulse" />
            ))}
          </div>
        ) : insights.length > 0 ? (
          insights.map((insight) => (
            <div
              key={insight.id}
              className={`p-2 rounded border ${getStrengthColor(insight.strength)} group`}
            >
              <div className="flex items-start gap-2 mb-1">
                <div className="pt-0.5 flex-shrink-0">
                  {getTypeIcon(insight.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-slate-200">{insight.title}</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">{insight.description}</p>
                </div>
              </div>
              <div className="mt-1.5 p-1.5 bg-black/20 rounded border border-current/20">
                <div className="flex items-start justify-between gap-1">
                  <span className="text-[10px] text-slate-300 flex-1">{insight.action}</span>
                  <button
                    onClick={() => copyToClipboard(insight.action, insight.id)}
                    className="p-0.5 opacity-0 group-hover:opacity-100 hover:bg-current/20 rounded transition-all flex-shrink-0"
                    title="Copy to clipboard"
                  >
                    {copiedId === insight.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-slate-500" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-center h-full text-slate-600 text-xs">
            {symbol ? 'No insights available' : 'Select a symbol to view insights'}
          </div>
        )}
      </div>
    </div>
  );
}
