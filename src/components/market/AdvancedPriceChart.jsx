import React, { useState, useEffect } from 'react';
import { InvokeLLM } from '@/api/llm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ComposedChart, Line, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Loader2, Activity, BarChart3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function AdvancedPriceChart({ symbol, initialTimeframe = '1d' }) {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState(initialTimeframe);
  const [showVolume, setShowVolume] = useState(true);
  const [showMA, setShowMA] = useState(true);
  const [stats, setStats] = useState(null);

  const fetchAdvancedData = async () => {
    if (!symbol) return;
    
    setLoading(true);
    try {
      const result = await InvokeLLM({
        prompt: `Get detailed historical OHLCV (Open, High, Low, Close, Volume) data for ${symbol} for the ${selectedTimeframe} timeframe. 
        
        Return JSON with:
        - data: array of at least 50-100 candles with fields: timestamp, open, high, low, close, volume
        - current_price: current market price
        - change_24h: 24h price change percentage
        - high_24h: 24h high
        - low_24h: 24h low
        - volume_24h: 24h volume
        - market_cap: market cap if applicable
        
        Make sure timestamps are properly formatted and prices are realistic for ${symbol}.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  timestamp: { type: "string" },
                  open: { type: "number" },
                  high: { type: "number" },
                  low: { type: "number" },
                  close: { type: "number" },
                  volume: { type: "number" }
                }
              }
            },
            current_price: { type: "number" },
            change_24h: { type: "number" },
            high_24h: { type: "number" },
            low_24h: { type: "number" },
            volume_24h: { type: "number" },
            market_cap: { type: "number" }
          }
        }
      });

      if (result.data && Array.isArray(result.data)) {
        // Calculate moving averages
        const processedData = result.data.map((candle, idx, arr) => {
          // 20-period MA
          const ma20Start = Math.max(0, idx - 19);
          const ma20Data = arr.slice(ma20Start, idx + 1);
          const ma20 = ma20Data.reduce((sum, c) => sum + c.close, 0) / ma20Data.length;
          
          // 50-period MA
          const ma50Start = Math.max(0, idx - 49);
          const ma50Data = arr.slice(ma50Start, idx + 1);
          const ma50 = ma50Data.reduce((sum, c) => sum + c.close, 0) / ma50Data.length;

          return {
            ...candle,
            ma20: ma20Data.length >= 10 ? ma20 : null,
            ma50: ma50Data.length >= 20 ? ma50 : null,
            time: new Date(candle.timestamp).getTime()
          };
        });

        setChartData(processedData);
        setStats({
          current: result.current_price,
          change: result.change_24h,
          high: result.high_24h,
          low: result.low_24h,
          volume: result.volume_24h,
          marketCap: result.market_cap
        });
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvancedData();
  }, [symbol, selectedTimeframe]);

  const timeframes = [
    { value: '1h', label: '1H', interval: 'minute' },
    { value: '4h', label: '4H', interval: 'minute' },
    { value: '1d', label: '1D', interval: 'hour' },
    { value: '1w', label: '1W', interval: 'day' },
    { value: '1M', label: '1M', interval: 'day' },
    { value: '3M', label: '3M', interval: 'day' },
    { value: '1Y', label: '1Y', interval: 'week' }
  ];

  const calculateMetrics = () => {
    if (chartData.length < 2) return null;
    
    const prices = chartData.map(c => c.close);
    const volumes = chartData.map(c => c.volume);
    const firstPrice = prices[0];
    const lastPrice = prices[prices.length - 1];
    const change = ((lastPrice - firstPrice) / firstPrice) * 100;
    const high = Math.max(...prices);
    const low = Math.min(...prices);
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
    
    // Volatility (standard deviation)
    const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
    const variance = prices.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / prices.length;
    const volatility = Math.sqrt(variance);
    
    return { change, high, low, avgVolume, volatility, firstPrice, lastPrice };
  };

  const metrics = calculateMetrics();

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0].payload;
    return (
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-xl">
        <div className="text-xs text-slate-400 mb-2">
          {new Date(data.time).toLocaleString()}
        </div>
        <div className="space-y-1">
          <div className="flex justify-between gap-4">
            <span className="text-slate-400 text-xs">O:</span>
            <span className="text-white text-xs font-mono">{data.open?.toFixed(5)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400 text-xs">H:</span>
            <span className="text-emerald-400 text-xs font-mono">{data.high?.toFixed(5)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400 text-xs">L:</span>
            <span className="text-rose-400 text-xs font-mono">{data.low?.toFixed(5)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400 text-xs">C:</span>
            <span className="text-white text-xs font-mono">{data.close?.toFixed(5)}</span>
          </div>
          {data.volume && (
            <div className="flex justify-between gap-4 pt-1 border-t border-slate-700">
              <span className="text-slate-400 text-xs">Vol:</span>
              <span className="text-blue-400 text-xs font-mono">{data.volume.toLocaleString()}</span>
            </div>
          )}
          {showMA && data.ma20 && (
            <div className="flex justify-between gap-4">
              <span className="text-slate-400 text-xs">MA20:</span>
              <span className="text-purple-400 text-xs font-mono">{data.ma20.toFixed(5)}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="border-b border-slate-800">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <CardTitle className="text-2xl font-bold text-white flex items-center gap-2">
                {symbol}
              </CardTitle>
              {stats && (
                <Badge variant={stats.change >= 0 ? 'default' : 'destructive'} className="px-3 py-1">
                  {stats.change >= 0 ? '+' : ''}{stats.change.toFixed(2)}%
                </Badge>
              )}
            </div>
            
            {stats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Current Price</div>
                  <div className="text-lg font-bold text-white">${stats.current?.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">24h High</div>
                  <div className="text-sm font-semibold text-emerald-400">${stats.high?.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">24h Low</div>
                  <div className="text-sm font-semibold text-rose-400">${stats.low?.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">24h Volume</div>
                  <div className="text-sm font-semibold text-blue-400">{stats.volume?.toLocaleString()}</div>
                </div>
              </div>
            )}
          </div>
          
          <div className="flex flex-col gap-3">
            <div className="flex gap-2 flex-wrap">
              {timeframes.map(({ value, label }) => (
                <Button
                  key={value}
                  variant={selectedTimeframe === value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedTimeframe(value)}
                  className="h-8"
                >
                  {label}
                </Button>
              ))}
            </div>
            
            <div className="flex gap-2">
              <Button
                variant={showVolume ? 'default' : 'outline'}
                size="sm"
                onClick={() => setShowVolume(!showVolume)}
                className="h-8"
              >
                <BarChart3 className="w-4 h-4 mr-1" />
                Volume
              </Button>
              <Button
                variant={showMA ? 'default' : 'outline'}
                size="sm"
                onClick={() => setShowMA(!showMA)}
                className="h-8"
              >
                <Activity className="w-4 h-4 mr-1" />
                MA
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-6">
        {loading ? (
          <div className="h-[500px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
        ) : chartData.length > 0 ? (
          <div className="space-y-4">
            {/* Main Price Chart */}
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={chartData}>
                <defs>
                  <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis 
                  dataKey="time" 
                  stroke="#94a3b8" 
                  style={{ fontSize: 11 }}
                  tickFormatter={(time) => {
                    const date = new Date(time);
                    if (selectedTimeframe === '1Y' || selectedTimeframe === '3M') {
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    } else if (selectedTimeframe === '1M' || selectedTimeframe === '1w') {
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }
                    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                  }}
                />
                <YAxis 
                  yAxisId="price"
                  stroke="#94a3b8" 
                  style={{ fontSize: 11 }}
                  domain={['auto', 'auto']}
                  tickFormatter={(value) => `$${value.toFixed(2)}`}
                />
                <Tooltip content={<CustomTooltip />} />
                
                {/* High-Low Area */}
                <Area
                  yAxisId="price"
                  type="monotone"
                  dataKey="high"
                  stroke="none"
                  fill="url(#priceGradient)"
                  fillOpacity={0.1}
                />
                <Area
                  yAxisId="price"
                  type="monotone"
                  dataKey="low"
                  stroke="none"
                  fill="#1e293b"
                  fillOpacity={1}
                />
                
                {/* Close Price Line */}
                <Line
                  yAxisId="price"
                  type="monotone"
                  dataKey="close"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: '#3b82f6' }}
                />
                
                {/* Moving Averages */}
                {showMA && (
                  <>
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="ma20"
                      stroke="#a855f7"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="5 5"
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="ma50"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="5 5"
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>

            {/* Volume Chart */}
            {showVolume && (
              <ResponsiveContainer width="100%" height={120}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="time" 
                    stroke="#94a3b8" 
                    style={{ fontSize: 11 }}
                    tickFormatter={(time) => {
                      const date = new Date(time);
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    style={{ fontSize: 11 }}
                    tickFormatter={(value) => {
                      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
                      if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
                      return value;
                    }}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                    formatter={(value) => [value.toLocaleString(), 'Volume']}
                  />
                  <Bar 
                    dataKey="volume" 
                    fill="#3b82f6" 
                    opacity={0.6}
                    radius={[4, 4, 0, 0]}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}

            {/* Metrics Summary */}
            {metrics && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-4 border-t border-slate-800">
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400">Change</div>
                  <div className={`text-lg font-bold ${metrics.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {metrics.change >= 0 ? '+' : ''}{metrics.change.toFixed(2)}%
                  </div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400">High</div>
                  <div className="text-lg font-bold text-white">${metrics.high.toFixed(2)}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400">Low</div>
                  <div className="text-lg font-bold text-white">${metrics.low.toFixed(2)}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400">Avg Volume</div>
                  <div className="text-lg font-bold text-white">{metrics.avgVolume.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400">Volatility</div>
                  <div className="text-lg font-bold text-white">{metrics.volatility.toFixed(2)}</div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="h-[500px] flex flex-col items-center justify-center text-slate-500">
            <Activity className="w-12 h-12 mb-4" />
            <div>No market data available</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}