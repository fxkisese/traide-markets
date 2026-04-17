import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Trophy, AlertTriangle, Zap } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function StrategyAnalysis({ trades }) {
  if (!trades || trades.length === 0) return null;

  // By trade type
  const tradeTypes = [...new Set(trades.map(t => t.trade_type).filter(Boolean))];
  const byTradeType = tradeTypes.map(type => {
    const typeTrades = trades.filter(t => t.trade_type === type);
    const wins = typeTrades.filter(t => t.win).length;
    const pnl = typeTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const avgWin = wins > 0 ? typeTrades.filter(t => t.win).reduce((s, t) => s + t.pnl, 0) / wins : 0;
    const losses = typeTrades.length - wins;
    const avgLoss = losses > 0 ? Math.abs(typeTrades.filter(t => !t.win).reduce((s, t) => s + t.pnl, 0) / losses) : 0;
    return {
      name: type,
      trades: typeTrades.length,
      wins,
      losses,
      winRate: typeTrades.length > 0 ? (wins / typeTrades.length) * 100 : 0,
      pnl,
      profitFactor: avgLoss > 0 ? avgWin / avgLoss : 0,
    };
  }).sort((a, b) => b.pnl - a.pnl);

  // By session
  const sessions = [...new Set(trades.map(t => t.session).filter(Boolean))];
  const bySession = sessions.map(session => {
    const sessionTrades = trades.filter(t => t.session === session);
    const wins = sessionTrades.filter(t => t.win).length;
    const pnl = sessionTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    return {
      name: session,
      trades: sessionTrades.length,
      winRate: sessionTrades.length > 0 ? (wins / sessionTrades.length) * 100 : 0,
      pnl,
    };
  }).sort((a, b) => b.pnl - a.pnl);

  // By direction
  const longTrades = trades.filter(t => t.direction === 'Long');
  const shortTrades = trades.filter(t => t.direction === 'Short');
  const directionData = [
    {
      name: 'Long',
      trades: longTrades.length,
      winRate: longTrades.length > 0 ? (longTrades.filter(t => t.win).length / longTrades.length) * 100 : 0,
      pnl: longTrades.reduce((s, t) => s + (t.pnl || 0), 0),
    },
    {
      name: 'Short',
      trades: shortTrades.length,
      winRate: shortTrades.length > 0 ? (shortTrades.filter(t => t.win).length / shortTrades.length) * 100 : 0,
      pnl: shortTrades.reduce((s, t) => s + (t.pnl || 0), 0),
    },
  ];

  // Best & worst performers (by setup)
  const setups = [...new Set(trades.map(t => t.setup_type).filter(Boolean))];
  const setupPerf = setups.map(setup => {
    const st = trades.filter(t => t.setup_type === setup);
    return {
      setup,
      pnl: st.reduce((s, t) => s + (t.pnl || 0), 0),
      trades: st.length,
      winRate: st.length > 0 ? (st.filter(t => t.win).length / st.length) * 100 : 0,
    };
  }).filter(s => s.trades >= 2); // need at least 2 trades to be meaningful

  const bestSetup = setupPerf.length > 0 ? setupPerf.reduce((best, s) => s.pnl > best.pnl ? s : best, setupPerf[0]) : null;
  const worstSetup = setupPerf.length > 0 ? setupPerf.reduce((worst, s) => s.pnl < worst.pnl ? s : worst, setupPerf[0]) : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-1">Strategy Analysis</h2>
        <p className="text-slate-400 text-sm">Identify what's working and what's not</p>
      </div>

      {/* Best / Worst Strategy */}
      {(bestSetup || worstSetup) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bestSetup && (
            <Card className="bg-emerald-950/30 border-emerald-800/40">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-emerald-500/10 rounded-xl">
                  <Trophy className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs text-emerald-400 font-medium uppercase tracking-wider mb-1">Best Setup</div>
                  <div className="text-lg font-bold text-white">{bestSetup.setup}</div>
                  <div className="text-sm text-slate-400">{bestSetup.trades} trades · {bestSetup.winRate.toFixed(0)}% WR · <span className="text-emerald-400 font-semibold">+${bestSetup.pnl.toFixed(2)}</span></div>
                </div>
              </CardContent>
            </Card>
          )}
          {worstSetup && worstSetup.setup !== bestSetup?.setup && (
            <Card className="bg-rose-950/30 border-rose-800/40">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-rose-500/10 rounded-xl">
                  <AlertTriangle className="w-6 h-6 text-rose-400" />
                </div>
                <div>
                  <div className="text-xs text-rose-400 font-medium uppercase tracking-wider mb-1">Worst Setup</div>
                  <div className="text-lg font-bold text-white">{worstSetup.setup}</div>
                  <div className="text-sm text-slate-400">{worstSetup.trades} trades · {worstSetup.winRate.toFixed(0)}% WR · <span className="text-rose-400 font-semibold">${worstSetup.pnl.toFixed(2)}</span></div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* By Trade Type & Session */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {byTradeType.length > 0 && (
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2 text-base">
                <Zap className="w-4 h-4 text-yellow-400" />
                P&L by Trade Type
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byTradeType} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis type="number" stroke="#94a3b8" style={{ fontSize: 11 }} tickFormatter={v => `$${v.toFixed(0)}`} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" style={{ fontSize: 11 }} width={80} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                    formatter={(v, n) => n === 'pnl' ? [`$${v.toFixed(2)}`, 'P&L'] : [v, n]}
                  />
                  <Bar dataKey="pnl" radius={[0, 6, 6, 0]}>
                    {byTradeType.map((entry, i) => (
                      <Cell key={i} fill={entry.pnl >= 0 ? '#10b981' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-2">
                {byTradeType.map(t => (
                  <div key={t.name} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{t.name}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-slate-500">{t.winRate.toFixed(0)}% WR</span>
                      <span className="text-slate-500">{t.trades} trades</span>
                      <span className={`font-semibold w-20 text-right ${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {bySession.length > 0 && (
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2 text-base">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                P&L by Session
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={bySession} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis type="number" stroke="#94a3b8" style={{ fontSize: 11 }} tickFormatter={v => `$${v.toFixed(0)}`} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" style={{ fontSize: 11 }} width={100} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                    formatter={(v, n) => n === 'pnl' ? [`$${v.toFixed(2)}`, 'P&L'] : [v, n]}
                  />
                  <Bar dataKey="pnl" radius={[0, 6, 6, 0]}>
                    {bySession.map((entry, i) => (
                      <Cell key={i} fill={entry.pnl >= 0 ? '#3b82f6' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-2">
                {bySession.map(s => (
                  <div key={s.name} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{s.name}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-slate-500">{s.winRate.toFixed(0)}% WR</span>
                      <span className="text-slate-500">{s.trades} trades</span>
                      <span className={`font-semibold w-20 text-right ${s.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {s.pnl >= 0 ? '+' : ''}${s.pnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Long vs Short */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2 text-base">
            <TrendingDown className="w-4 h-4 text-purple-400" />
            Long vs Short Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {directionData.map(d => (
              <div key={d.name} className="p-4 bg-slate-800/50 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-lg font-bold ${d.name === 'Long' ? 'text-emerald-400' : 'text-rose-400'}`}>{d.name}</span>
                  <span className={`text-xl font-bold ${d.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {d.pnl >= 0 ? '+' : ''}${d.pnl.toFixed(2)}
                  </span>
                </div>
                <div className="flex gap-6 text-sm">
                  <div>
                    <div className="text-slate-500 text-xs">Trades</div>
                    <div className="text-white font-semibold">{d.trades}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 text-xs">Win Rate</div>
                    <div className="text-white font-semibold">{d.winRate.toFixed(1)}%</div>
                  </div>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${d.name === 'Long' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.min(d.winRate, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}