import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import BreachAlert from '../components/BreachAlert';
import { checkAccountBreach } from '../components/utils/breachDetection';
import { format } from 'date-fns';
import { normalizeTrades, computeStats, computeEquityCurve, computeDrawdown } from '../components/utils/tradeUtils';
import { computePerformance } from '../components/utils/analyticsEngine';
import AdvancedPnLCalendar from '../components/analytics/AdvancedPnLCalendar.jsx';
import StrategyAnalysis from '../components/analytics/StrategyAnalysis';
import AITradeAnalysis from '../components/analytics/AITradeAnalysis';
import RiskMonitor from '../components/terminal/RiskMonitor';
import FundamentalsPanel from '../components/terminal/FundamentalsPanel';
import TerminalMarketWire from '../components/terminal/TerminalMarketWire';
import TerminalInsights from '../components/terminal/TerminalInsights';
import TerminalCorrelation from '../components/terminal/TerminalCorrelation';
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts';
import { TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';

function MetricCard({ label, value, sub, color = 'slate', tooltip }) {
  const colorMap = {
    slate: 'text-white', emerald: 'text-emerald-400', rose: 'text-rose-400',
    amber: 'text-amber-400', blue: 'text-blue-400', violet: 'text-violet-400',
  };
  return (
    <div className="group relative p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm hover:border-slate-700 transition-all">
      <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-2">{label}</div>
      <div className={`text-lg font-bold font-mono ${colorMap[color]}`}>{value}</div>
      {sub && <div className="text-[10px] text-slate-700 mt-1">{sub}</div>}
      {tooltip && (
        <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-10 bg-slate-900 border border-slate-700 text-[10px] text-slate-400 px-3 py-2 rounded-sm shadow-xl w-52 leading-relaxed">
          {tooltip}
        </div>
      )}
    </div>
  );
}

/** @param {{ data: any[], dataKey: string, color: string, height?: number }} props */
function MiniChart({ data, dataKey, color, height = 120 }) {
  if (!data || data.length < 2) {
    return <div style={{ height }} className="flex items-center justify-center text-[9px] text-slate-800">No data yet</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.3} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={1.5} fill={`url(#grad-${color.replace('#', '')})`} dot={false} />
        <Tooltip
          contentStyle={{ background: '#0d1117', border: '1px solid #1e293b', fontSize: 10 }}
          formatter={(v) => [`$${(Number(v) || 0).toFixed(2)}`, '']}
          labelFormatter={() => ''}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** @param {{ trades: any[] }} props */
function PnLHistogram({ trades }) {
  if (!trades || trades.length === 0) return null;
  const pnls = trades.map(t => t.pnl || 0);
  const min = Math.min(...pnls), max = Math.max(...pnls);
  const range = max - min || 1;
  const bucketSize = range / 10;
  const buckets = Array.from({ length: 10 }, (_, i) => {
    const start = min + i * bucketSize;
    const end = start + bucketSize;
    const count = pnls.filter(p => p >= start && (i === 9 ? p <= end : p < end)).length;
    return { label: `$${start.toFixed(0)}`, count, fill: start >= 0 ? '#10b981' : '#ef4444' };
  }).filter(b => b.count > 0);

  return (
    <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-4">
      <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-3">P&amp;L Distribution</div>
      <ResponsiveContainer width="100%" height={120}>
        <BarChart data={buckets}>
          <XAxis dataKey="label" tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: '#0d1117', border: '1px solid #1e293b', fontSize: 10 }} />
          <Bar dataKey="count" radius={[2, 2, 0, 0]} fill="#3b82f6" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const TABS = [
  { key: 'performance', label: 'Performance' },
  { key: 'risk', label: 'Risk' },
  { key: 'strategy', label: 'Strategy' },
  { key: 'calendar', label: 'Calendar' },
];

/** @type {React.FC} */
export default function AnalyticsPage() {
  /** @type {[any, (v: any) => void]} */
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [timeRange, setTimeRange] = useState('all');
  /** @type {[any, (v: any) => void]} */
  const [currentUser, setCurrentUser] = useState(null);
  const [userLoading, setUserLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('performance');
  const [fundamentalSymbol, setFundamentalSymbol] = useState('');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });

  useEffect(() => {
    null /* TODO: replace with useAuth() */
      .then(u => { setCurrentUser(u); setUserLoading(false); })
      .catch(() => { setUserLoading(false); });
    const stored = localStorage.getItem('selectedAccountId');
    if (stored) setSelectedAccountId(stored);
  }, []);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser?.id }, '-created_date'),
    enabled: !!currentUser?.email,
    initialData: []
  });

  const { data: allTrades = [] } = useQuery({
    queryKey: ['trades', currentUser?.email, accounts.map(a => a.id).join(',')],
    queryFn: async () => {
      const trades = await entities.Trade.list('-created_date');
      return trades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser?.email && accounts.length > 0,
    initialData: []
  });

  // ── Loading / auth guards ──────────────────────────────────────────────
  if (userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-[10px] text-slate-700 uppercase tracking-widest animate-pulse">Loading terminal…</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-xs text-slate-600">Authentication required</div>
          <button onClick={() => window.location.href = '/login'}
            className="px-4 py-2 border border-slate-700 text-slate-400 text-xs rounded-sm hover:border-slate-600 transition-all">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  /** @param {any[]} trades */
  const filterByRange = (trades) => {
    if (customDateRange.start && customDateRange.end) {
      const s = new Date(customDateRange.start);
      const e = new Date(customDateRange.end); e.setHours(23, 59, 59, 999);
      return trades.filter(t => t.entry_date && new Date(t.entry_date) >= s && new Date(t.entry_date) <= e);
    }
    if (timeRange === 'all') return trades;
    const days = timeRange === '7d' ? 7 : 30;
    const cutoff = new Date(Date.now() - days * 86400000);
    return trades.filter(t => t.entry_date && new Date(t.entry_date) >= cutoff);
  };

  const normalized = normalizeTrades(allTrades);
  const baseTrades = selectedAccountId
    ? normalized.filter((t) => t.account_id === selectedAccountId && t.status === 'closed')
    : normalized.filter((t) => t.status === 'closed');
  const trades = filterByRange(baseTrades);
  const allFiltered = selectedAccountId
    ? normalized.filter((t) => t.account_id === selectedAccountId)
    : normalized;

  // Use centralized analytics engine — single source of truth
  const perf = computePerformance(trades);
  const { totalTrades, wins, losses, winRate, totalPnL, avgWin, avgLoss, profitFactor, expectancy, avgDurationMin } = perf;
  const stats = computeStats(trades); // keep for legacy StrategyAnalysis / AITradeAnalysis

  const rawEquity = computeEquityCurve(trades, selectedAccount?.size || 1);
  const equityCurve = rawEquity.map((p) => ({ ...p, date: format(new Date(p.date), 'MMM d') }));
  const drawdownData = computeDrawdown(rawEquity).map((p) => ({ ...p, date: format(new Date(p.date), 'MMM d') }));

  /** @param {number} m */
  const formatDuration = (m) => m < 60 ? `${Math.round(m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;

  const uniqueSymbols = [...new Set(allFiltered.map((t) => t.symbol).filter(Boolean))];
  const noTrades = trades.length === 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Terminal</p>
          <h1 className="text-xl font-bold text-white tracking-tight">Analytics</h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {accounts.map(a => (
            <button key={a.id}
              onClick={() => { setSelectedAccountId(a.id); localStorage.setItem('selectedAccountId', a.id); }}
              className={`px-3 py-1.5 text-xs border rounded-sm transition-all font-mono ${
                selectedAccountId === a.id
                  ? 'border-blue-500/60 bg-blue-500/10 text-blue-400'
                  : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-300'
              }`}>
              {a.name}
            </button>
          ))}
          {['7d', '30d', 'all'].map(r => (
            <button key={r}
              onClick={() => { setTimeRange(r); setCustomDateRange({ start: '', end: '' }); }}
              className={`px-2.5 py-1 text-[10px] border rounded-sm transition-all ${
                timeRange === r && !customDateRange.start
                  ? 'border-slate-600 text-slate-300'
                  : 'border-slate-800 text-slate-700 hover:border-slate-700'
              }`}>
              {r === 'all' ? 'All' : r}
            </button>
          ))}
          <input type="date" value={customDateRange.start}
            onChange={e => setCustomDateRange(p => ({ ...p, start: e.target.value }))}
            className="px-2 py-1 bg-slate-900 border border-slate-800 rounded-sm text-[10px] text-slate-500 focus:outline-none" />
          <input type="date" value={customDateRange.end}
            onChange={e => setCustomDateRange(p => ({ ...p, end: e.target.value }))}
            className="px-2 py-1 bg-slate-900 border border-slate-800 rounded-sm text-[10px] text-slate-500 focus:outline-none" />
        </div>
      </div>

      {/* Breach alert */}
      {selectedAccount && (
        <BreachAlert
          account={selectedAccount}
          trades={baseTrades}
          breachDetails={checkAccountBreach(selectedAccount, baseTrades)}
        />
      )}

      {/* No account selected */}
      {!selectedAccountId && accounts.length > 0 && (
        <div className="p-8 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
          <div className="text-xs text-slate-700 mb-1">Select a portfolio above to view analytics</div>
        </div>
      )}

      {/* No accounts at all */}
      {accounts.length === 0 && (
        <div className="p-8 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
          <div className="text-xs text-slate-700 mb-1">No portfolios found</div>
          <div className="text-[10px] text-slate-800">Create a portfolio on the Dashboard to get started.</div>
        </div>
      )}

      {selectedAccountId && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* ── LEFT: KPI + tabs ── */}
          <div className="xl:col-span-8 space-y-4">
            {/* KPI strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <MetricCard label="Net P&L"
                value={`${totalPnL >= 0 ? '+' : ''}$${Math.abs(totalPnL).toFixed(2)}`}
                sub="realized"
                color={totalPnL >= 0 ? 'emerald' : 'rose'}
                tooltip="Cumulative realized P&L from all closed trades." />
              <MetricCard label="Win Rate"
                value={`${winRate.toFixed(1)}%`}
                sub={`${wins}W · ${losses}L`}
                color={winRate >= 50 ? 'emerald' : winRate >= 35 ? 'amber' : 'rose'}
                tooltip="% of closed trades that were profitable." />
              <MetricCard label="Profit Factor"
                value={profitFactor.toFixed(2)}
                sub="Avg W / Avg L"
                color={profitFactor >= 1.5 ? 'emerald' : profitFactor >= 1 ? 'amber' : 'rose'}
                tooltip=">1.5 is solid. Ratio of gross wins to gross losses." />
              <MetricCard label="Expectancy"
                value={`${expectancy >= 0 ? '+' : ''}$${Math.abs(expectancy).toFixed(2)}`}
                sub="per trade"
                color={expectancy >= 0 ? 'emerald' : 'rose'}
                tooltip="Expected $ per trade on average." />
              <MetricCard label="Avg Duration"
                value={avgDurationMin > 0 ? formatDuration(avgDurationMin) : '—'}
                sub="per trade"
                tooltip="Average time from entry to exit across all trades." />
              <MetricCard label="Trades" value={totalTrades} sub="closed" tooltip="Total number of closed trades." />
            </div>

            {/* Tabs */}
            <div className="flex gap-0 border-b border-slate-800/60">
              {TABS.map(tab => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 text-[10px] uppercase tracking-widest transition-all border-b-2 -mb-px ${
                    activeTab === tab.key
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-slate-600 hover:text-slate-400'
                  }`}>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Empty state */}
            {noTrades && activeTab !== 'calendar' ? (
              <div className="p-10 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
                <BarChart3 className="w-6 h-6 text-slate-800 mx-auto mb-3" />
                <div className="text-xs text-slate-700 mb-1">No closed trades in this range</div>
                <div className="text-[10px] text-slate-800">Log 5+ trades to activate all analytics panels.</div>
              </div>
            ) : activeTab === 'performance' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="text-[9px] text-slate-700 uppercase tracking-widest">Equity Curve</div>
                        {equityCurve.length > 0 && (
                          <div className="text-[10px] text-slate-600 font-mono mt-0.5">
                            Final: <span className={equityCurve[equityCurve.length - 1]?.cumulative >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              ${(equityCurve[equityCurve.length - 1]?.cumulative || 0).toFixed(2)}
                            </span>
                          </div>
                        )}
                      </div>
                      <TrendingUp className="w-4 h-4 text-slate-700" />
                    </div>
                    <MiniChart data={equityCurve} dataKey="cumulative" color={totalPnL >= 0 ? '#10b981' : '#ef4444'} height={160} />
                  </div>
                  <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="text-[9px] text-slate-700 uppercase tracking-widest">Drawdown</div>
                        {drawdownData.length > 0 && (
                          <div className="text-[10px] text-rose-800 font-mono mt-0.5">
                            Max: ${Math.abs(Math.min(...drawdownData.map((d) => d.drawdown), 0)).toFixed(2)}
                          </div>
                        )}
                      </div>
                      <TrendingDown className="w-4 h-4 text-slate-700" />
                    </div>
                    <MiniChart data={drawdownData} dataKey="drawdown" color="#ef4444" height={160} />
                  </div>
                </div>
                <PnLHistogram trades={trades} />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'Avg Win', value: `+$${avgWin.toFixed(2)}`, color: 'text-emerald-400' },
                    { label: 'Avg Loss', value: `-$${avgLoss.toFixed(2)}`, color: 'text-rose-400' },
                    { label: 'Largest Win', value: `+$${Math.max(...trades.map(t => t.pnl || 0), 0).toFixed(2)}`, color: 'text-emerald-400' },
                    { label: 'Largest Loss', value: `$${Math.min(...trades.map(t => t.pnl || 0), 0).toFixed(2)}`, color: 'text-rose-400' },
                  ].map(m => (
                    <div key={m.label} className="p-3 bg-[#0d1117] border border-slate-800/80 rounded-sm">
                      <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1.5">{m.label}</div>
                      <div className={`text-sm font-mono font-bold ${m.color}`}>{m.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeTab === 'risk' ? (
              <div className="space-y-4">
                <RiskMonitor trades={allFiltered} account={selectedAccount} />
                <AITradeAnalysis trades={trades} stats={stats} />
              </div>
            ) : activeTab === 'strategy' ? (
              <StrategyAnalysis trades={trades} />
            ) : activeTab === 'calendar' ? (
              <AdvancedPnLCalendar trades={trades} />
            ) : null}
          </div>

          {/* ── RIGHT SIDEBAR ── */}
          <div className="xl:col-span-4 space-y-4">
            <RiskMonitor trades={allFiltered} account={selectedAccount} />
            <TerminalMarketWire />

            {/* Fundamentals */}
            <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-3">
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-2">Fundamentals</div>
              <div className="flex gap-1.5 flex-wrap mb-2">
                {uniqueSymbols.slice(0, 5).map(sym => (
                  <button key={sym} onClick={() => setFundamentalSymbol(sym)}
                    className={`text-[9px] px-2 py-0.5 border rounded-sm transition-all font-mono ${
                      fundamentalSymbol === sym ? 'border-slate-600 text-slate-300' : 'border-slate-800 text-slate-700 hover:border-slate-700'
                    }`}>
                    {sym}
                  </button>
                ))}
                <input value={fundamentalSymbol} onChange={e => setFundamentalSymbol(e.target.value.toUpperCase())}
                  placeholder="Type symbol…"
                  className="flex-1 min-w-0 px-2 py-0.5 text-[9px] bg-slate-900 border border-slate-800 rounded-sm text-slate-400 placeholder-slate-800 focus:outline-none" />
              </div>
              {fundamentalSymbol && (
                <FundamentalsPanel
                  symbol={fundamentalSymbol}
                  assetType={allFiltered.find(t => t.symbol === fundamentalSymbol)?.asset_type || 'stocks'}
                />
              )}
            </div>

            <TerminalCorrelation selectedPairs={uniqueSymbols.slice(0, 4)} />
            <TerminalInsights symbol={fundamentalSymbol || uniqueSymbols[0]} timeframe="1h" />
          </div>
        </div>
      )}
    </div>
  );
}