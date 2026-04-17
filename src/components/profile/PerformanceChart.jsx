import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { LineChart as LineChartIcon } from 'lucide-react';

export default function PerformanceChart({ trades }) {
  const getPerformanceData = () => {
    const sortedTrades = [...trades].sort((a, b) => 
      new Date(a.entry_date) - new Date(b.entry_date)
    );

    const data = [];
    let cumulative = 0;
    
    sortedTrades.forEach((trade, idx) => {
      cumulative += trade.pnl || 0;
      const date = new Date(trade.entry_date);
      data.push({
        date: `${date.getMonth() + 1}/${date.getDate()}`,
        cumulative,
        tradeNum: idx + 1
      });
    });

    return data;
  };

  const data = getPerformanceData();

  if (data.length === 0) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <LineChartIcon className="w-5 h-5 text-blue-400" />
            Cumulative Performance
          </CardTitle>
        </CardHeader>
        <CardContent className="text-slate-400 text-center py-8">
          No trades yet. Your performance chart will appear here.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <LineChartIcon className="w-5 h-5 text-blue-400" />
          Cumulative Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <defs>
              <linearGradient id="colorCumulative" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="date" stroke="#94a3b8" style={{ fontSize: 12 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 12 }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
              labelStyle={{ color: '#cbd5e1' }}
              formatter={(value) => [`$${value.toFixed(0)}`, 'Cumulative P&L']}
            />
            <Line
              type="monotone"
              dataKey="cumulative"
              stroke="#10b981"
              strokeWidth={2}
              dot={{ fill: '#10b981', r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}