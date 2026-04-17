import React, { useState, useEffect } from 'react';
import { BarChart3, AlertCircle, RefreshCw } from 'lucide-react';

export default function FundamentalsPanel({ symbol, assetType = 'stock' }) {
  const [fundamentals, setFundamentals] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedSection, setExpandedSection] = useState('valuation');

  useEffect(() => {
    if (!symbol) return;
    fetchFundamentals();
  }, [symbol]);

  const fetchFundamentals = async () => {
    setLoading(true);
    try {
      // API call would go here
      setFundamentals({
        peRatio: 22.5,
        pbRatio: 3.2,
        debtToEquity: 0.45,
        freeCashFlow: '2.3B',
        revenueGrowth: 12.5,
        profitMargin: 18.2,
        eps: 5.82,
        epsGrowth: 8.3,
        roic: 15.4,
        industry: 'Technology',
        marketCap: '850B',
      });
      setError(null);
    } catch (err) {
      setError('Failed to load fundamentals');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-slate-400" />
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Fundamentals</h3>
        </div>
        <button onClick={fetchFundamentals} className="p-1 hover:bg-slate-800 rounded transition-colors" disabled={loading}>
          <RefreshCw className={`w-3 h-3 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-2 bg-rose-900/20 border border-rose-900/40 rounded-sm mb-2">
          <AlertCircle className="w-3 h-3 text-rose-400" />
          <span className="text-[11px] text-rose-300">{error}</span>
        </div>
      )}

      {fundamentals && !loading && (
        <div className="space-y-2">
          {/* Valuation Section */}
          <div className="border border-slate-800 rounded-sm overflow-hidden">
            <button
              onClick={() => setExpandedSection(expandedSection === 'valuation' ? null : 'valuation')}
              className="w-full px-2 py-2 bg-slate-900/40 hover:bg-slate-900/60 flex items-center justify-between text-xs font-semibold text-slate-300 uppercase tracking-wide transition-colors"
            >
              <span>Valuation</span>
              <span className="text-slate-600">{expandedSection === 'valuation' ? '−' : '+'}</span>
            </button>
            {expandedSection === 'valuation' && (
              <div className="p-2 space-y-1.5 bg-slate-900/20">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">P/E Ratio</span>
                  <span className="text-slate-200 font-mono">{fundamentals.peRatio}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">P/B Ratio</span>
                  <span className="text-slate-200 font-mono">{fundamentals.pbRatio}</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Market Cap</span>
                  <span className="text-slate-200 font-mono">{fundamentals.marketCap}</span>
                </div>
              </div>
            )}
          </div>

          {/* Growth Section */}
          <div className="border border-slate-800 rounded-sm overflow-hidden">
            <button
              onClick={() => setExpandedSection(expandedSection === 'growth' ? null : 'growth')}
              className="w-full px-2 py-2 bg-slate-900/40 hover:bg-slate-900/60 flex items-center justify-between text-xs font-semibold text-slate-300 uppercase tracking-wide transition-colors"
            >
              <span>Growth</span>
              <span className="text-slate-600">{expandedSection === 'growth' ? '−' : '+'}</span>
            </button>
            {expandedSection === 'growth' && (
              <div className="p-2 space-y-1.5 bg-slate-900/20">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Revenue Growth</span>
                  <span className={`font-mono font-semibold ${fundamentals.revenueGrowth >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {fundamentals.revenueGrowth >= 0 ? '+' : ''}{fundamentals.revenueGrowth}%
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">EPS Growth</span>
                  <span className={`font-mono font-semibold ${fundamentals.epsGrowth >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {fundamentals.epsGrowth >= 0 ? '+' : ''}{fundamentals.epsGrowth}%
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">EPS</span>
                  <span className="text-slate-200 font-mono">${fundamentals.eps}</span>
                </div>
              </div>
            )}
          </div>

          {/* Efficiency Section */}
          <div className="border border-slate-800 rounded-sm overflow-hidden">
            <button
              onClick={() => setExpandedSection(expandedSection === 'efficiency' ? null : 'efficiency')}
              className="w-full px-2 py-2 bg-slate-900/40 hover:bg-slate-900/60 flex items-center justify-between text-xs font-semibold text-slate-300 uppercase tracking-wide transition-colors"
            >
              <span>Efficiency</span>
              <span className="text-slate-600">{expandedSection === 'efficiency' ? '−' : '+'}</span>
            </button>
            {expandedSection === 'efficiency' && (
              <div className="p-2 space-y-1.5 bg-slate-900/20">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Profit Margin</span>
                  <span className={`font-mono font-semibold ${fundamentals.profitMargin >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {fundamentals.profitMargin}%
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">ROIC</span>
                  <span className={`font-mono font-semibold ${fundamentals.roic >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {fundamentals.roic}%
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Free Cash Flow</span>
                  <span className="text-slate-200 font-mono">{fundamentals.freeCashFlow}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-8 bg-slate-900/40 rounded animate-pulse" />
          ))}
        </div>
      )}
    </div>
  );
}
