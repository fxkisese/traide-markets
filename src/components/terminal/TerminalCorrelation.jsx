import React, { useState, useEffect } from 'react';
import { Grid3X3, RefreshCw, Info } from 'lucide-react';

export default function TerminalCorrelation({ selectedPairs = ['EURUSD', 'GBPUSD', 'USDJPY'] }) {
  const [correlations, setCorrelations] = useState({});
  const [loading, setLoading] = useState(false);
  const [timeframe, setTimeframe] = useState('daily');
  const [showLegend, setShowLegend] = useState(false);

  const pairs = selectedPairs.length > 0 ? selectedPairs : ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD'];

  useEffect(() => {
    fetchCorrelations();
  }, [selectedPairs, timeframe]);

  const fetchCorrelations = async () => {
    setLoading(true);
    try {
      // Generate mock correlation matrix
      const matrix = {};
      for (let i = 0; i < pairs.length; i++) {
        matrix[pairs[i]] = {};
        for (let j = 0; j < pairs.length; j++) {
          if (i === j) {
            matrix[pairs[i]][pairs[j]] = 1.0;
          } else if (i > j) {
            matrix[pairs[i]][pairs[j]] = matrix[pairs[j]][pairs[i]];
          } else {
            const value = Math.random() * 2 - 1; // Random between -1 and 1
            matrix[pairs[i]][pairs[j]] = parseFloat(value.toFixed(2));
          }
        }
      }
      setCorrelations(matrix);
    } catch (err) {
      console.error('Error fetching correlations:', err);
    } finally {
      setLoading(false);
    }
  };

  const getCorrelationColor = (value) => {
    if (value > 0.7) return 'bg-emerald-900/60 text-emerald-300';
    if (value > 0.3) return 'bg-blue-900/60 text-blue-300';
    if (value > -0.3) return 'bg-slate-800/60 text-slate-300';
    if (value > -0.7) return 'bg-orange-900/60 text-orange-300';
    return 'bg-rose-900/60 text-rose-300';
  };

  const getCorrelationBar = (value) => {
    if (value > 0) {
      return { width: `${value * 100}%`, color: 'bg-emerald-600' };
    } else {
      return { width: `${Math.abs(value) * 100}%`, color: 'bg-rose-600' };
    }
  };

  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Grid3X3 className="w-4 h-4 text-slate-400" />
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Correlations</h3>
          <button
            onClick={() => setShowLegend(!showLegend)}
            className="p-0.5 text-slate-600 hover:text-slate-400 transition-colors"
            title="Show legend"
          >
            <Info className="w-3 h-3" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="px-2 py-1 bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded hover:border-slate-700 focus:outline-none"
          >
            <option value="hourly">Hourly</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <button
            onClick={fetchCorrelations}
            disabled={loading}
            className="p-1 hover:bg-slate-800 rounded transition-colors"
          >
            <RefreshCw className={`w-3 h-3 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Legend */}
      {showLegend && (
        <div className="px-3 py-2 border-b border-slate-800 bg-slate-900/20">
          <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-2">Legend</div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-emerald-600 rounded-sm" />
              <span className="text-slate-400">Positive (&gt;0.7)</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-blue-600 rounded-sm" />
              <span className="text-slate-400">Moderate (0.3-0.7)</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-slate-700 rounded-sm" />
              <span className="text-slate-400">Neutral (-0.3-0.3)</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-rose-600 rounded-sm" />
              <span className="text-slate-400">Negative (&lt;-0.7)</span>
            </div>
          </div>
        </div>
      )}

      {/* Matrix */}
      <div className="flex-1 overflow-auto p-2">
        {loading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-6 bg-slate-900/40 rounded animate-pulse" />
            ))}
          </div>
        ) : Object.keys(correlations).length > 0 ? (
          <div className="space-y-2">
            {pairs.map((pair1) => (
              <div key={pair1} className="space-y-1">
                <div className="text-[10px] font-semibold text-slate-400">{pair1}</div>
                <div className="space-y-0.5">
                  {pairs.map((pair2) => {
                    if (pair1 === pair2) return null;
                    const corrValue = correlations[pair1]?.[pair2] || 0;
                    const bar = getCorrelationBar(corrValue);

                    return (
                      <div key={`${pair1}-${pair2}`} className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 w-12 flex-shrink-0">{pair2}</span>
                        <div className="flex-1 mx-2 h-4 bg-slate-900 rounded-sm overflow-hidden flex items-center">
                          {corrValue !== 0 && (
                            <div
                              className={bar.color}
                              style={{ width: bar.width }}
                              title={`Correlation: ${corrValue}`}
                            />
                          )}
                        </div>
                        <span className={`font-mono font-semibold w-10 text-right ${corrValue > 0 ? 'text-emerald-400' : corrValue < 0 ? 'text-rose-400' : 'text-slate-500'}`}>
                          {corrValue > 0 ? '+' : ''}{corrValue.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-600 text-xs">
            No correlation data available
          </div>
        )}
      </div>
    </div>
  );
}
