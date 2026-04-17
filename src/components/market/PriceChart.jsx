import React, { useState, useEffect } from 'react';
import { InvokeLLM } from '@/api/llm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, Loader2 } from 'lucide-react';

export default function PriceChart({ symbol, timeframe = '1d' }) {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState(timeframe);

  const fetchHistoricalData = async () => {
    if (!symbol) return;
    
    setLoading(true);
    try {
      const result = await InvokeLLM({
        prompt: `Get historical price data for ${symbol} for the ${selectedTimeframe} timeframe. Return at least 20-30 data points with timestamps and prices. Format as JSON array with 'time' and 'price' fields.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  price: { type: "number" },
                  volume: { type: "number" }
                }
              }
            },
            current_price: { type: "number" },
            change_24h: { type: "number" }
          }
        }
      });

      if (result.data && Array.isArray(result.data)) {
        setChartData(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch historical data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistoricalData();
  }, [symbol, selectedTimeframe]);

  const timeframes = [
    { value: '4h', label: '4H' },
    { value: '1d', label: '1D' },
    { value: '1w', label: '1W' },
    { value: '1M', label: '1M' },
    { value: '3M', label: '3M' },
    { value: '1Y', label: '1Y' }
  ];

  const calculatePriceChange = () => {
    if (chartData.length < 2) return { percent: 0, absolute: 0 };
    const firstPrice = chartData[0].price;
    const lastPrice = chartData[chartData.length - 1].price;
    const absolute = lastPrice - firstPrice;
    const percent = ((absolute / firstPrice) * 100);
    return { percent, absolute };
  };

  const priceChange = calculatePriceChange();

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <CardTitle className="text-white flex items-center gap-2 mb-2">
              <TrendingUp className="w-5 h-5 text-blue-400" />
              {symbol} Price Chart
            </CardTitle>
            {chartData.length > 0 && (
              <div className={`flex items-center gap-2 ${priceChange.percent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {priceChange.percent >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                <span className="text-lg font-bold">
                  {priceChange.percent >= 0 ? '+' : ''}{priceChange.percent.toFixed(2)}%
                </span>
                <span className="text-sm">
                  ({priceChange.absolute >= 0 ? '+' : ''}{priceChange.absolute.toFixed(2)})
                </span>
              </div>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {timeframes.map(({ value, label }) => (
              <Button
                key={value}
                variant={selectedTimeframe === value ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTimeframe(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-[400px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
        ) : chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis 
                dataKey="time" 
                stroke="#94a3b8" 
                style={{ fontSize: 12 }}
                tickFormatter={(value) => {
                  try {
                    const date = new Date(value);
                    if (selectedTimeframe === '1Y' || selectedTimeframe === '3M') {
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    } else if (selectedTimeframe === '1M' || selectedTimeframe === '1w') {
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }
                    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                  } catch {
                    return value;
                  }
                }}
              />
              <YAxis 
                stroke="#94a3b8" 
                style={{ fontSize: 12 }}
                domain={['auto', 'auto']}
                tickFormatter={(value) => value.toFixed(2)}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1e293b', 
                  border: '1px solid #334155', 
                  borderRadius: 8 
                }}
                labelStyle={{ color: '#cbd5e1' }}
                formatter={(value) => [`$${value.toFixed(2)}`, 'Price']}
              />
              <Area 
                type="monotone" 
                dataKey="price" 
                stroke="#3b82f6" 
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorPrice)"
                dot={false}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[400px] flex items-center justify-center text-slate-500">
            No historical data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}