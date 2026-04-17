import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BarChart3 } from 'lucide-react';

export default function StrategyShowcase({ trades }) {
  const getStrategyStats = () => {
    const strategyCounts = {};
    const strategyStats = {};

    trades.forEach(t => {
      const setup = t.setup_type || 'Unknown';
      strategyCounts[setup] = (strategyCounts[setup] || 0) + 1;
      
      if (!strategyStats[setup]) {
        strategyStats[setup] = { wins: 0, losses: 0, totalPnL: 0, trades: [] };
      }
      strategyStats[setup].wins += t.win ? 1 : 0;
      strategyStats[setup].losses += t.win ? 0 : 1;
      strategyStats[setup].totalPnL += t.pnl || 0;
      strategyStats[setup].trades.push(t);
    });

    return Object.entries(strategyStats)
      .map(([setup, stats]) => ({
        name: setup,
        trades: stats.trades.length,
        winRate: stats.trades.length > 0 ? (stats.wins / stats.trades.length) * 100 : 0,
        totalPnL: stats.totalPnL,
        wins: stats.wins,
        losses: stats.losses
      }))
      .sort((a, b) => b.trades - a.trades);
  };

  const strategies = getStrategyStats();

  if (strategies.length === 0) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-400" />
            Trading Strategies
          </CardTitle>
        </CardHeader>
        <CardContent className="text-slate-400 text-center py-8">
          No strategies recorded yet. Complete some trades to see strategy performance.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-purple-400" />
          Trading Strategies ({strategies.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {strategies.map(strategy => (
          <div key={strategy.name} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50 hover:border-slate-600 transition-colors">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-white font-semibold">{strategy.name}</h3>
                <div className="flex gap-2 mt-2">
                  <Badge variant="outline" className="text-xs">
                    {strategy.trades} trades
                  </Badge>
                  <Badge variant={strategy.winRate >= 50 ? 'default' : 'secondary'} className="text-xs">
                    {strategy.winRate.toFixed(1)}% win
                  </Badge>
                </div>
              </div>
              <div className={`text-right ${strategy.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                <div className="text-lg font-bold">{strategy.totalPnL >= 0 ? '+' : ''}${strategy.totalPnL.toFixed(0)}</div>
                <div className="text-xs text-slate-400">{strategy.wins}W / {strategy.losses}L</div>
              </div>
            </div>
            <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600"
                style={{ width: `${strategy.winRate}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}