import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, Activity, RefreshCw } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

export default function RealTimeMarketFeed({ symbols = ['AAPL', 'EURUSD', 'BTCUSD', 'SPY', 'GOLD'], compact = false }) {
  const [selectedCategory, setSelectedCategory] = useState('all');

  const { data: marketData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['real-time-market', symbols.join(',')],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `Get REAL-TIME market data for these assets: ${symbols.join(', ')}

For each asset provide:
- symbol
- name (full name)
- asset_type (stock/forex/crypto/commodity)
- current_price
- change_24h (price change)
- change_percent_24h
- volume_24h
- high_24h
- low_24h
- market_cap (if applicable)
- mini_chart (array of last 24 price points for sparkline)

Use REAL current market data with accurate prices.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            assets: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  symbol: { type: "string" },
                  name: { type: "string" },
                  asset_type: { type: "string" },
                  current_price: { type: "number" },
                  change_24h: { type: "number" },
                  change_percent_24h: { type: "number" },
                  volume_24h: { type: "number" },
                  high_24h: { type: "number" },
                  low_24h: { type: "number" },
                  market_cap: { type: "number" },
                  mini_chart: { type: "array", items: { type: "number" } }
                }
              }
            },
            last_updated: { type: "string" }
          }
        }
      });
      return result;
    },
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 15000
  });

  const filteredAssets = selectedCategory === 'all' 
    ? marketData?.assets 
    : marketData?.assets?.filter(a => a.asset_type === selectedCategory);

  if (isLoading && !marketData) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-blue-400">
            <Activity className="w-5 h-5 animate-pulse" />
            <span>Loading market data...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (compact) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {filteredAssets?.slice(0, 5).map((asset) => (
          <div key={asset.symbol} className="p-3 bg-slate-900 rounded-lg border border-slate-800">
            <div className="text-xs text-slate-500 mb-1">{asset.symbol}</div>
            <div className="text-lg font-bold text-white">
              ${asset.current_price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
            </div>
            <div className={`text-xs font-medium ${(asset.change_percent_24h || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {(asset.change_percent_24h || 0) >= 0 ? '+' : ''}{(asset.change_percent_24h || 0).toFixed(2)}%
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-400" />
            Live Market Data
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="text-xs text-slate-500">
              Updated: {marketData?.last_updated}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Category Filter */}
        <div className="flex gap-2 flex-wrap">
          {['all', 'stock', 'forex', 'crypto', 'commodity'].map((cat) => (
            <Button
              key={cat}
              variant={selectedCategory === cat ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory(cat)}
              className={selectedCategory === cat ? 'bg-blue-600' : 'border-slate-700'}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Button>
          ))}
        </div>

        {/* Assets List */}
        <div className="space-y-3">
          {filteredAssets?.map((asset) => (
            <div
              key={asset.symbol}
              className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50 hover:border-slate-600 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-bold text-lg">{asset.symbol}</span>
                      <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                        {asset.asset_type}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-500">{asset.name}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-white">
                    ${asset.current_price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
                  </div>
                  <div className={`text-sm font-semibold flex items-center justify-end gap-1 ${
                    (asset.change_percent_24h || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}>
                    {(asset.change_percent_24h || 0) >= 0 ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    {(asset.change_percent_24h || 0) >= 0 ? '+' : ''}{(asset.change_percent_24h || 0).toFixed(2)}%
                  </div>
                </div>
              </div>

              {/* Mini Chart */}
              {asset.mini_chart && asset.mini_chart.length > 0 && (
                <div className="h-12 mb-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={asset.mini_chart.map((price, idx) => ({ price, idx }))}>
                      <Line
                        type="monotone"
                        dataKey="price"
                        stroke={(asset.change_percent_24h || 0) >= 0 ? '#34d399' : '#f87171'}
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">High</div>
                  <div className="text-white font-semibold">
                    ${asset.high_24h?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Low</div>
                  <div className="text-white font-semibold">
                    ${asset.low_24h?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Volume</div>
                  <div className="text-white font-semibold">
                    {((asset.volume_24h || 0) / 1000000).toFixed(1)}M
                  </div>
                </div>
                {asset.market_cap && (
                  <div>
                    <div className="text-slate-500">Market Cap</div>
                    <div className="text-white font-semibold">
                      ${((asset.market_cap || 0) / 1000000000).toFixed(1)}B
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}