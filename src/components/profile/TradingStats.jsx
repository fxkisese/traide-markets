import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Target, Award, Percent } from 'lucide-react';

export default function TradingStats({ accounts, trades }) {
  const calculateStats = () => {
    const totalTrades = trades.length;
    const winTrades = trades.filter(t => t.win).length;
    const lossTrades = totalTrades - winTrades;
    const winRate = totalTrades > 0 ? (winTrades / totalTrades) * 100 : 0;
    
    const totalPnL = trades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const avgWin = winTrades > 0 
      ? trades.filter(t => t.win).reduce((sum, t) => sum + (t.pnl || 0), 0) / winTrades 
      : 0;
    const avgLoss = lossTrades > 0 
      ? Math.abs(trades.filter(t => !t.win).reduce((sum, t) => sum + (t.pnl || 0), 0) / lossTrades) 
      : 0;
    const profitFactor = avgLoss > 0 ? avgWin / avgLoss : 0;
    
    // Calculate max drawdown
    let maxDD = 0;
    let peak = 0;
    let cumulative = 0;
    trades.forEach(t => {
      cumulative += t.pnl || 0;
      peak = Math.max(peak, cumulative);
      maxDD = Math.max(maxDD, peak - cumulative);
    });
    
    const totalAccountSize = accounts.reduce((sum, a) => sum + (a.size || 0), 0);
    const maxDDPercent = totalAccountSize > 0 ? (maxDD / totalAccountSize) * 100 : 0;
    
    return { totalTrades, winRate, totalPnL, avgWin, avgLoss, profitFactor, maxDDPercent };
  };

  const stats = calculateStats();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Win Rate</span>
            <Target className="w-5 h-5 text-blue-400" />
          </div>
          <div className="text-3xl font-bold text-white">{stats.winRate.toFixed(1)}%</div>
          <div className="text-xs text-slate-500 mt-1">{Math.round(stats.totalTrades * stats.winRate / 100)} / {stats.totalTrades} trades</div>
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Total P&L</span>
            <TrendingUp className={`w-5 h-5 ${stats.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`} />
          </div>
          <div className={`text-3xl font-bold ${stats.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {stats.totalPnL >= 0 ? '+' : ''}${stats.totalPnL.toFixed(0)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{stats.totalTrades} trades</div>
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Profit Factor</span>
            <Award className="w-5 h-5 text-yellow-400" />
          </div>
          <div className="text-3xl font-bold text-white">{stats.profitFactor.toFixed(2)}</div>
          <div className="text-xs text-slate-500 mt-1">avg win / avg loss</div>
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Avg Win</span>
            <TrendingUp className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold text-emerald-400">${stats.avgWin.toFixed(0)}</div>
          <div className="text-xs text-slate-500 mt-1">per winning trade</div>
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Avg Loss</span>
            <TrendingDown className="w-5 h-5 text-rose-400" />
          </div>
          <div className="text-3xl font-bold text-rose-400">-${stats.avgLoss.toFixed(0)}</div>
          <div className="text-xs text-slate-500 mt-1">per losing trade</div>
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm">Max Drawdown</span>
            <Percent className="w-5 h-5 text-rose-400" />
          </div>
          <div className="text-3xl font-bold text-white">{stats.maxDDPercent.toFixed(1)}%</div>
          <div className="text-xs text-slate-500 mt-1">peak to trough</div>
        </CardContent>
      </Card>
    </div>
  );
}