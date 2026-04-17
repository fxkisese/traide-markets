import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';

export default function HistoricalDataChart({ symbol = 'AAPL' }) {
  const [period, setPeriod] = useState('1M');
  const [chartType, setChartType] = useState('line');

  const { data: historicalData, isLoading } = useQuery({
    queryKey: ['historical-data', symbol, period],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `Get historical price data for ${symbol} for the ${period} period.

Provide:
- Daily OHLC data (Open, High, Low, Close)
- Volume
- Date for each data point
- Calculate moving averages (MA20, MA50)

Return realistic historical data for the specified period.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            symbol: { type: "string" },
            period: { type: "string" },
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  date: { type: "string" },
                  open: { type: "number" },
                  high: { type: "number" },
                  low: { type: "number" },
                  close: { type: "number" },
                  volume: { type: "number" },
                  ma20: { type: "number" },
                  ma50: { type: "number" }
                }
              }
            },
            current_price: { type: "number" },
            change_percent: { type: "number" }
          }
        }
      });
      return result;
    },
    staleTime: 5 * 60 * 1000
  });

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-400" />
            {symbol} - Historical Data
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-24 bg-slate-800 border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="1D">1 Day</SelectItem>
                <SelectItem value="1W">1 Week</SelectItem>
                <SelectItem value="1M">1 Month</SelectItem>
                <SelectItem value="3M">3 Months</SelectItem>
                <SelectItem value="6M">6 Months</SelectItem>
                <SelectItem value="1Y">1 Year</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-1">
              <Button
                variant={chartType === 'line' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChartType('line')}
                className={chartType === 'line' ? 'bg-blue-600' : ''}
              >
                Line
              </Button>
              <Button
                variant={chartType === 'area' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setChartType('area')}
                className={chartType === 'area' ? 'bg-blue-600' : ''}
              >
                Area
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-64 flex items-center justify-center text-slate-500">
            Loading historical data...
          </div>
        ) : (
          <>
            {/* Price Info */}
            <div className="mb-4 flex items-center gap-4">
              <div>
                <div className="text-sm text-slate-500">Current Price</div>
                <div className="text-2xl font-bold text-white">
                  ${historicalData?.current_price?.toFixed(2) || '0.00'}
                </div>
              </div>
              <div>
                <div className="text-sm text-slate-500">Change ({period})</div>
                <div className={`text-lg font-semibold ${
                  (historicalData?.change_percent || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}>
                  {(historicalData?.change_percent || 0) >= 0 ? '+' : ''}
                  {(historicalData?.change_percent || 0).toFixed(2)}%
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'line' ? (
                  <LineChart data={historicalData?.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px'
                      }}
                      labelStyle={{ color: '#94a3b8' }}
                    />
                    <Line type="monotone" dataKey="close" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="ma20" stroke="#10b981" strokeWidth={1} dot={false} strokeDasharray="3 3" />
                    <Line type="monotone" dataKey="ma50" stroke="#f59e0b" strokeWidth={1} dot={false} strokeDasharray="3 3" />
                  </LineChart>
                ) : (
                  <AreaChart data={historicalData?.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} domain={['auto', 'auto']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px'
                      }}
                      labelStyle={{ color: '#94a3b8' }}
                    />
                    <Area type="monotone" dataKey="close" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 mt-4 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <div className="w-3 h-0.5 bg-blue-500" />
                <span>Close</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-0.5 bg-emerald-500 border-dashed" />
                <span>MA20</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-0.5 bg-amber-500 border-dashed" />
                <span>MA50</span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}