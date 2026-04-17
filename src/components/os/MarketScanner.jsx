import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Radar, RefreshCw, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';

const ASSETS = ['EUR/USD', 'GBP/USD', 'US30', 'NAS100', 'XAUUSD', 'SCOM', 'EQTY', 'BTC/USD', 'S&P 500', 'OIL'];

async function fetchScan(assets, userSetups) {
  return InvokeLLM({
    prompt: `You are an institutional-grade market scanner AI. Current date: ${new Date().toISOString()}.

Search live internet sources for current price action and technical conditions across these assets: ${assets.join(', ')}.

Trader's known setups: ${userSetups || 'Supply/Demand zones, liquidity sweeps, trend continuation'}.

For each asset that has a notable setup forming RIGHT NOW, generate an alert. Only include assets with HIGH-QUALITY setups. Include 3-6 alerts maximum.

For each alert provide:
- asset: ticker/symbol
- setup_type: one of [Liquidity Sweep, Supply Zone Reaction, Demand Zone Reaction, Breakout Structure, Trend Continuation, Reversal Signal]
- direction: Buy or Sell
- confidence: number 50-90
- timeframe: e.g. 1H, 4H, Daily
- summary: 1 sentence description of what's happening
- key_level: the important price level
- risk_note: one sentence on risk to watch

Also provide:
- market_regime: overall market environment right now (Risk-On/Risk-Off/Mixed)
- regime_detail: 2 sentences on macro context driving markets today
- vix_condition: Low/Elevated/High
`,
    add_context_from_internet: true,
    response_json_schema: {
      type: 'object',
      properties: {
        alerts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              asset: { type: 'string' },
              setup_type: { type: 'string' },
              direction: { type: 'string' },
              confidence: { type: 'number' },
              timeframe: { type: 'string' },
              summary: { type: 'string' },
              key_level: { type: 'string' },
              risk_note: { type: 'string' },
            }
          }
        },
        market_regime: { type: 'string' },
        regime_detail: { type: 'string' },
        vix_condition: { type: 'string' },
      }
    }
  });
}

function ConfidenceBar({ score }) {
  const color = score >= 75 ? 'bg-emerald-500' : score >= 60 ? 'bg-amber-500' : 'bg-slate-600';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`text-[10px] font-mono font-semibold ${score >= 75 ? 'text-emerald-400' : score >= 60 ? 'text-amber-400' : 'text-slate-500'}`}>{score}%</span>
    </div>
  );
}

export default function MarketScanner({ trades, accounts }) {
  const [selectedAssets, setSelectedAssets] = useState(ASSETS.slice(0, 6));

  // Derive user's known setups from trade history
  const setups = [...new Set(trades.map(t => t.setup_type).filter(Boolean))].slice(0, 4).join(', ');

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['market-scanner', selectedAssets.join(',')],
    queryFn: () => fetchScan(selectedAssets, setups),
    staleTime: 1000 * 60 * 5,
    refetchInterval: 1000 * 60 * 5,
  });

  const alerts = data?.alerts || [];
  const regime = data?.market_regime || '—';
  const regimeDetail = data?.regime_detail || '';
  const vix = data?.vix_condition || '—';

  const regimeColor = regime === 'Risk-On' ? 'text-emerald-400' : regime === 'Risk-Off' ? 'text-rose-400' : 'text-amber-400';
  const vixColor = vix === 'High' ? 'text-rose-400' : vix === 'Elevated' ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className="space-y-4">
      {/* Market Regime Banner */}
      <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Market Regime</div>
              <div className={`text-sm font-bold font-mono ${regimeColor}`}>{regime}</div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Volatility</div>
              <div className={`text-sm font-bold font-mono ${vixColor}`}>{vix}</div>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Active Alerts</div>
              <div className="text-sm font-bold font-mono text-white">{alerts.length}</div>
            </div>
            {regimeDetail && (
              <>
                <div className="w-px h-8 bg-slate-800 hidden md:block" />
                <p className="text-[10px] text-slate-500 max-w-md leading-relaxed hidden md:block">{regimeDetail}</p>
              </>
            )}
          </div>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-800 text-slate-600 text-[10px] rounded-sm hover:border-slate-700 hover:text-slate-400 transition-all"
          >
            <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Asset Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[9px] text-slate-700 uppercase tracking-widest">Watch:</span>
        {ASSETS.map(a => (
          <button
            key={a}
            onClick={() => setSelectedAssets(prev =>
              prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]
            )}
            className={`text-[9px] px-2 py-0.5 border rounded-sm transition-all font-mono ${
              selectedAssets.includes(a)
                ? 'border-blue-500/50 text-blue-400 bg-blue-950/20'
                : 'border-slate-800 text-slate-700 hover:border-slate-700'
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      {/* Alerts Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 bg-[#0d1117] border border-slate-800/80 rounded-sm animate-pulse" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div className="p-12 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
          <Radar className="w-6 h-6 text-slate-800 mx-auto mb-3" />
          <p className="text-xs text-slate-700">No high-quality setups detected in current market conditions.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {alerts.map((alert, i) => {
            const isBuy = alert.direction === 'Buy';
            const borderColor = isBuy ? 'border-emerald-800/50' : 'border-rose-800/50';
            const topBorder = isBuy ? 'border-emerald-500' : 'border-rose-500';
            const Icon = isBuy ? TrendingUp : TrendingDown;
            const iconColor = isBuy ? 'text-emerald-400' : 'text-rose-400';

            return (
              <div key={i} className={`p-4 bg-[#0d1117] border ${borderColor} rounded-sm border-t-2 ${topBorder} space-y-3`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
                      <span className="text-sm font-bold font-mono text-white">{alert.asset}</span>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded-sm font-mono uppercase ${isBuy ? 'bg-emerald-950/40 text-emerald-500' : 'bg-rose-950/40 text-rose-500'}`}>{alert.direction}</span>
                    </div>
                    <div className="text-[9px] text-slate-600 mt-0.5 font-mono">{alert.timeframe} · {alert.setup_type}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] text-slate-700 uppercase tracking-widest">Level</div>
                    <div className="text-[10px] font-mono text-slate-400">{alert.key_level}</div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">{alert.summary}</p>

                <ConfidenceBar score={alert.confidence} />

                {alert.risk_note && (
                  <div className="flex items-start gap-1.5 p-2 bg-amber-950/15 border border-amber-900/30 rounded-sm">
                    <AlertTriangle className="w-2.5 h-2.5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-[9px] text-amber-700 leading-relaxed">{alert.risk_note}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}