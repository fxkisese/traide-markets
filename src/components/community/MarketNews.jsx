import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  TrendingUp, 
  TrendingDown, 
  Clock,
  Bell,
  BarChart3,
  Calendar,
  Flame,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Bookmark,
  BookmarkCheck,
  Filter,
  Activity,
  TrendingDown as Bearish,
  Equal,
  Sparkles,
  Maximize2,
  X,
  Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { LineChart as RechartsLine, Line, ResponsiveContainer, ComposedChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Bar } from 'recharts';
import { toast } from 'sonner';
import AlertManager from '../market/AlertManager';

export default function MarketNews({ compact = false }) {
  const [expandedItems, setExpandedItems] = useState(new Set());
  const [bookmarked, setBookmarked] = useState(new Set());
  const [filterAsset, setFilterAsset] = useState('all');
  const [filterImpact, setFilterImpact] = useState('all');
  const [filterSentiment, setFilterSentiment] = useState('all');
  const [sortBy, setSortBy] = useState('time');
  const [showFilters, setShowFilters] = useState(false);
  const [liveAssetPrices, setLiveAssetPrices] = useState({});
  const [chartView, setChartView] = useState(null); // { symbol, type: 'alert'|'mover' }
  const [chartTimeframe, setChartTimeframe] = useState('1D');
  const [showMA, setShowMA] = useState(true);
  const [showRSI, setShowRSI] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showAlertManager, setShowAlertManager] = useState(false);

  // Fetch current user
  // User is available from useAuth() hook - no useEffect needed

  // Fetch user alerts
  const { data: userAlerts = [] } = useQuery({
    queryKey: ['alerts', currentUser?.email],
    queryFn: () => entities.Alert.filter({ user_email: currentUser.email, is_active: true }),
    enabled: !!currentUser?.email,
    initialData: []
  });

  const queryClient = useQueryClient();

  // Share to community mutation
  const shareToComMutation = useMutation({
    mutationFn: (postData) => entities.Post.create(postData),
    onSuccess: () => {
      toast.success('Shared to Community! 🚀', { duration: 3000, position: 'top-right' });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: () => {
      toast.error('Failed to share', { duration: 3000, position: 'top-right' });
    }
  });

  const shareAlert = (alert) => {
    if (!currentUser) { toast.error('Please login to share'); return; }
    shareToComMutation.mutate({
      user_email: currentUser.email,
      content: `🚨 ${alert.ticker} Alert\n\n${alert.headline}\n\n📊 ${alert.current_price} (${alert.price_change_percent >= 0 ? '+' : ''}${alert.price_change_percent}%)\n⚡ ${alert.action?.toUpperCase()}\n${alert.stop_loss ? `🛡️ SL: ${alert.stop_loss}\n` : ''}${alert.take_profit ? `🎯 TP: ${alert.take_profit}\n` : ''}📈 ${alert.probability_score}% confidence\n\n#${alert.ticker} #${alert.asset_class}`
    });
  };

  const shareMover = (mover) => {
    if (!currentUser) { toast.error('Please login to share'); return; }
    shareToComMutation.mutate({
      user_email: currentUser.email,
      content: `🔥 ${mover.ticker} - ${mover.name}\n\n${mover.change_percent >= 0 ? '📈' : '📉'} ${mover.change_percent >= 0 ? '+' : ''}${mover.change_percent}% to ${mover.current_price}\n\n💡 ${mover.catalyst}\n${mover.next_support ? `🟢 Support: ${mover.next_support}\n` : ''}${mover.next_resistance ? `🔴 Resistance: ${mover.next_resistance}\n` : ''}⚡ ${mover.momentum} momentum\n\n#${mover.ticker} #${mover.asset_class}`
    });
  };

  const sharePrediction = (prediction) => {
    if (!currentUser) { toast.error('Please login to share'); return; }
    shareToComMutation.mutate({
      user_email: currentUser.email,
      content: `🤖 AI: ${prediction.asset}\n\n${prediction.direction === 'bullish' ? '📈' : prediction.direction === 'bearish' ? '📉' : '➡️'} ${prediction.prediction}\n\n📊 ${prediction.direction?.toUpperCase()}\n🎯 ${prediction.confidence_score}% confidence\n⏰ ${prediction.timeframe}\n${prediction.key_trigger ? `🔑 ${prediction.key_trigger}\n` : ''}${prediction.invalidation_level ? `❌ Invalid: ${prediction.invalidation_level}\n` : ''}\n#AI #${prediction.asset}`
    });
  };

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['market-hub-advanced'],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `Provide advanced real-time market intelligence with predictive analysis:

1. FLASH ALERTS (2-3 critical breaking events from last 2 hours):
   - headline, ticker, current_price, price_change_percent, impact (critical/high), 
   - catalyst, timestamp, action (buy/sell/watch), stop_loss, take_profit,
   - probability_score (0-100), asset_class (Forex/Stocks/Crypto/Commodities)

2. MARKET MOVERS (Top 6 biggest moves today):
   - ticker, name, current_price, change_percent, volume_surge_percent, catalyst, 
   - technical_level, momentum (strong/moderate/weak), next_support, next_resistance,
   - price_history_5min (array of 12 price points for mini chart), asset_class,
   - correlation_note (e.g., "Moving with SPY +0.85")

3. UPCOMING CATALYSTS (Next 6 events in 48h):
   - event, asset, scheduled_time, impact (high/medium/low), asset_class,
   - expected_volatility, consensus_view, trade_setup, risk_level,
   - historical_accuracy (e.g., "80% of past events caused >50 pip move"),
   - countdown_minutes, pre_positioning

4. SENTIMENT SNAPSHOT:
   - market_mood (extreme_fear/fear/neutral/greed/extreme_greed), vix_level,
   - trending_assets (5), sectors_moving, key_levels_today,
   - bullish_percent, bearish_percent, neutral_percent,
   - market_breadth (advancing/declining ratio), top_correlated_pairs

5. PREDICTIVE INSIGHTS (4 AI-driven predictions):
   - prediction, asset, direction (bullish/bearish/neutral), timeframe,
   - confidence_score (0-100), key_trigger, invalidation_level

6. CORRELATION MATRIX (top 3 correlated movements):
   - asset_pair (e.g., "EUR/USD + Gold"), correlation_strength (0-1),
   - insight, trade_opportunity

Provide REAL current data with specific numbers, prices, and actionable levels.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            flash_alerts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  headline: { type: "string" },
                  ticker: { type: "string" },
                  current_price: { type: "string" },
                  price_change_percent: { type: "number" },
                  impact: { type: "string" },
                  catalyst: { type: "string" },
                  timestamp: { type: "string" },
                  action: { type: "string" },
                  stop_loss: { type: "string" },
                  take_profit: { type: "string" },
                  probability_score: { type: "number" },
                  asset_class: { type: "string" }
                }
              }
            },
            market_movers: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  ticker: { type: "string" },
                  name: { type: "string" },
                  current_price: { type: "string" },
                  change_percent: { type: "number" },
                  volume_surge_percent: { type: "number" },
                  catalyst: { type: "string" },
                  technical_level: { type: "string" },
                  momentum: { type: "string" },
                  next_support: { type: "string" },
                  next_resistance: { type: "string" },
                  price_history_5min: { type: "array", items: { type: "number" } },
                  asset_class: { type: "string" },
                  correlation_note: { type: "string" }
                }
              }
            },
            upcoming_catalysts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  event: { type: "string" },
                  asset: { type: "string" },
                  scheduled_time: { type: "string" },
                  impact: { type: "string" },
                  asset_class: { type: "string" },
                  expected_volatility: { type: "string" },
                  consensus_view: { type: "string" },
                  trade_setup: { type: "string" },
                  risk_level: { type: "string" },
                  historical_accuracy: { type: "string" },
                  countdown_minutes: { type: "number" },
                  pre_positioning: { type: "string" }
                }
              }
            },
            sentiment: {
              type: "object",
              properties: {
                market_mood: { type: "string" },
                vix_level: { type: "number" },
                trending_assets: { type: "array", items: { type: "string" } },
                sectors_moving: { type: "string" },
                key_levels_today: { type: "string" },
                bullish_percent: { type: "number" },
                bearish_percent: { type: "number" },
                neutral_percent: { type: "number" },
                market_breadth: { type: "string" },
                top_correlated_pairs: { type: "array", items: { type: "string" } }
              }
            },
            predictive_insights: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  prediction: { type: "string" },
                  asset: { type: "string" },
                  direction: { type: "string" },
                  timeframe: { type: "string" },
                  confidence_score: { type: "number" },
                  key_trigger: { type: "string" },
                  invalidation_level: { type: "string" }
                }
              }
            },
            correlation_matrix: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  asset_pair: { type: "string" },
                  correlation_strength: { type: "number" },
                  insight: { type: "string" },
                  trade_opportunity: { type: "string" }
                }
              }
            }
          }
        }
      });
      return result;
    },
    staleTime: 1000 * 60 * 1.5,
    refetchInterval: 1000 * 60 * 1.5
  });

  // Check alerts whenever data updates
  useEffect(() => {
    if (!data || !userAlerts.length || !currentUser) return;

    userAlerts.forEach(async (alert) => {
      let shouldTrigger = false;
      let message = '';

      try {
        if (alert.alert_type === 'ai_prediction' && data.predictive_insights) {
          const matchingPrediction = data.predictive_insights.find(
            p => p.asset === alert.symbol &&
            p.direction?.toLowerCase() === alert.condition &&
            p.confidence_score >= alert.confidence_min
          );
          
          if (matchingPrediction) {
            shouldTrigger = true;
            message = `AI predicts ${alert.condition} move for ${alert.symbol} with ${matchingPrediction.confidence_score}% confidence`;
          }
        }

        if (alert.alert_type === 'price_change' && data.market_movers) {
          const mover = data.market_movers.find(m => m.ticker === alert.symbol);
          if (mover) {
            const changeAbs = Math.abs(mover.change_percent);
            if (alert.condition === 'above' && changeAbs > alert.threshold) {
              shouldTrigger = true;
              message = `${alert.symbol} moved ${mover.change_percent}% (threshold: ${alert.threshold}%)`;
            } else if (alert.condition === 'below' && changeAbs < alert.threshold) {
              shouldTrigger = true;
              message = `${alert.symbol} moved ${mover.change_percent}% (below threshold: ${alert.threshold}%)`;
            }
          }
        }

        if (alert.alert_type === 'vix_level' && data.sentiment?.vix_level) {
          if (alert.condition === 'above' && data.sentiment.vix_level > alert.threshold) {
            shouldTrigger = true;
            message = `VIX at ${data.sentiment.vix_level} (above ${alert.threshold})`;
          } else if (alert.condition === 'below' && data.sentiment.vix_level < alert.threshold) {
            shouldTrigger = true;
            message = `VIX at ${data.sentiment.vix_level} (below ${alert.threshold})`;
          }
        }

        if (shouldTrigger) {
          // Check if already triggered recently (within 5 minutes)
          const lastTriggered = alert.last_triggered ? new Date(alert.last_triggered) : null;
          const now = new Date();
          const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);

          if (!lastTriggered || lastTriggered < fiveMinutesAgo) {
            // Show notification
            toast.success(message, {
              duration: 5000,
              icon: '🔔',
              position: 'top-right'
            });

            // Update last triggered time
            await entities.Alert.update(alert.id, {
              last_triggered: now.toISOString()
            });

            queryClient.invalidateQueries({ queryKey: ['alerts'] });
          }
        }
      } catch (error) {
        console.error('Alert check error:', error);
      }
    });
  }, [data, userAlerts, currentUser, queryClient]);

  // Load bookmarks from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('market-bookmarks');
    if (saved) {
      setBookmarked(new Set(JSON.parse(saved)));
    }
  }, []);

  // Save bookmarks to localStorage
  useEffect(() => {
    localStorage.setItem('market-bookmarks', JSON.stringify([...bookmarked]));
  }, [bookmarked]);

  const toggleBookmark = (id) => {
    const newBookmarked = new Set(bookmarked);
    if (newBookmarked.has(id)) {
      newBookmarked.delete(id);
    } else {
      newBookmarked.add(id);
    }
    setBookmarked(newBookmarked);
  };

  const toggleExpand = (id) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedItems(newExpanded);
  };

  const getMoodConfig = (mood) => {
    switch (mood?.toLowerCase()) {
      case 'extreme_greed':
        return { color: 'text-emerald-400', bg: 'bg-emerald-500', label: 'Extreme Greed', value: 85 };
      case 'greed':
        return { color: 'text-green-400', bg: 'bg-green-500', label: 'Greed', value: 65 };
      case 'neutral':
        return { color: 'text-slate-400', bg: 'bg-slate-500', label: 'Neutral', value: 50 };
      case 'fear':
        return { color: 'text-orange-400', bg: 'bg-orange-500', label: 'Fear', value: 35 };
      case 'extreme_fear':
        return { color: 'text-red-400', bg: 'bg-red-500', label: 'Extreme Fear', value: 15 };
      default:
        return { color: 'text-slate-400', bg: 'bg-slate-500', label: 'Unknown', value: 50 };
    }
  };

  const getActionColor = (action) => {
    switch (action?.toLowerCase()) {
      case 'buy': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
      case 'sell': return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      default: return 'bg-blue-500/20 text-blue-400 border-blue-500/40';
    }
  };

  const getDirectionIcon = (direction) => {
    switch (direction?.toLowerCase()) {
      case 'bullish': return { icon: TrendingUp, color: 'text-emerald-400' };
      case 'bearish': return { icon: Bearish, color: 'text-rose-400' };
      default: return { icon: Equal, color: 'text-slate-400' };
    }
  };

  const assetClasses = ['all', 'Forex', 'Stocks', 'Crypto', 'Commodities'];
  const impactLevels = ['all', 'high', 'medium', 'low'];

  const filterData = (items, classKey = 'asset_class', impactKey = 'impact') => {
    if (!items) return [];
    let filtered = items.filter(item => {
      const assetMatch = filterAsset === 'all' || item[classKey] === filterAsset;
      const impactMatch = filterImpact === 'all' || item[impactKey]?.toLowerCase() === filterImpact;
      const sentimentMatch = filterSentiment === 'all' ||
        (filterSentiment === 'bullish' && (item.direction === 'bullish' || item.change_percent > 0 || item.price_change_percent > 0)) ||
        (filterSentiment === 'bearish' && (item.direction === 'bearish' || item.change_percent < 0 || item.price_change_percent < 0));
      return assetMatch && impactMatch && sentimentMatch;
    });
    
    if (sortBy === 'impact') {
      filtered.sort((a, b) => (b.probability_score || b.confidence_score || 0) - (a.probability_score || a.confidence_score || 0));
    } else if (sortBy === 'confidence') {
      filtered.sort((a, b) => (b.confidence_score || b.probability_score || 0) - (a.confidence_score || a.probability_score || 0));
    } else if (sortBy === 'change') {
      filtered.sort((a, b) => Math.abs(b.price_change_percent || b.change_percent || 0) - Math.abs(a.price_change_percent || a.change_percent || 0));
    }
    
    return filtered;
  };

  const MiniChart = ({ data }) => {
    if (!data || data.length === 0) return null;
    const chartData = data.map((value, idx) => ({ value, idx }));
    const isPositive = data[data.length - 1] > data[0];
    
    return (
      <ResponsiveContainer width={60} height={24}>
        <RechartsLine data={chartData}>
          <Line 
            type="monotone" 
            dataKey="value" 
            stroke={isPositive ? '#10b981' : '#ef4444'} 
            strokeWidth={1.5}
            dot={false}
          />
        </RechartsLine>
      </ResponsiveContainer>
    );
  };

  // Fetch detailed chart data
  const { data: chartData, isLoading: chartLoading } = useQuery({
    queryKey: ['chart-data', chartView?.symbol, chartTimeframe],
    queryFn: async () => {
      if (!chartView?.symbol) return null;
      
      try {
      
      const intervals = {
        '1D': '15min for last 24 hours (96 data points)',
        '1W': '1 hour for last 7 days (168 data points)',
        '1M': '4 hours for last 30 days (180 data points)'
      };

      const result = await InvokeLLM({
        prompt: `Provide REAL historical OHLCV (Open, High, Low, Close, Volume) data for ${chartView.symbol} with ${intervals[chartTimeframe]}.

Also include:
- 20-period and 50-period Simple Moving Averages
- 14-period RSI values
- Current price and 24h change

Return as JSON array with this exact structure:
{
  "data": [
    {
      "timestamp": "2026-01-15 09:00",
      "open": 150.25,
      "high": 151.80,
      "low": 149.90,
      "close": 151.20,
      "volume": 2500000,
      "ma20": 150.50,
      "ma50": 149.80,
      "rsi": 65.5
    }
  ],
  "current_price": 151.20,
  "change_24h": 2.5,
  "volume_24h": 45000000
}

Use REAL data from the internet for accurate prices.`,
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
                  volume: { type: "number" },
                  ma20: { type: "number" },
                  ma50: { type: "number" },
                  rsi: { type: "number" }
                }
              }
            },
            current_price: { type: "number" },
            change_24h: { type: "number" },
            volume_24h: { type: "number" }
          }
        }
      });
      
      return result;
      } catch (error) {
        console.error('Chart data fetch error:', error);
        return null;
      }
    },
    enabled: !!chartView?.symbol,
    staleTime: 1000 * 60 * 2,
    refetchInterval: false,
    retry: 1
  });

  const FullChart = () => {
    if (!chartView) return null;

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
        onClick={() => setChartView(null)}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-black border-2 border-amber-500/30 rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="sticky top-0 bg-black/95 border-b border-amber-500/30 p-4 flex items-center justify-between backdrop-blur-sm z-10">
            <div className="flex items-center gap-4">
              <div>
                <h3 className="text-xl font-bold text-amber-400 font-mono">{chartView.symbol}</h3>
                {chartData && (
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-lg text-white font-mono">${chartData.current_price?.toFixed(2)}</span>
                    <span className={`text-sm font-bold font-mono ${chartData.change_24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {chartData.change_24h >= 0 ? '▲' : '▼'} {chartData.change_24h >= 0 ? '+' : ''}{chartData.change_24h}%
                    </span>
                  </div>
                )}
              </div>
              
              {/* Timeframe Selector */}
              <div className="flex gap-1">
                {['1D', '1W', '1M'].map(tf => (
                  <Button
                    key={tf}
                    variant={chartTimeframe === tf ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setChartTimeframe(tf)}
                    className={`h-7 px-3 text-xs font-mono ${
                      chartTimeframe === tf 
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/50' 
                        : 'text-slate-400 hover:text-amber-400'
                    }`}
                  >
                    {tf}
                  </Button>
                ))}
              </div>

              {/* Indicator Toggles */}
              <div className="flex gap-2 ml-4">
                <Button
                  variant={showMA ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setShowMA(!showMA)}
                  className={`h-7 px-3 text-xs font-mono ${
                    showMA 
                      ? 'bg-blue-500/20 text-blue-400 border border-blue-500/50' 
                      : 'text-slate-400'
                  }`}
                >
                  MA
                </Button>
                <Button
                  variant={showRSI ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setShowRSI(!showRSI)}
                  className={`h-7 px-3 text-xs font-mono ${
                    showRSI 
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/50' 
                      : 'text-slate-400'
                  }`}
                >
                  RSI
                </Button>
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setChartView(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Chart Area */}
          <div className="p-6">
            {chartLoading ? (
              <div className="h-96 flex items-center justify-center">
                <div className="text-amber-400 font-mono animate-pulse">Loading chart data...</div>
              </div>
            ) : chartData?.data ? (
              <div className="space-y-4">
                {/* Main Price Chart */}
                <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-4">
                  <ResponsiveContainer width="100%" height={400}>
                    <ComposedChart data={chartData.data}>
                      <defs>
                        <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#fbbf24" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis 
                        dataKey="timestamp" 
                        stroke="#94a3b8"
                        style={{ fontSize: 11, fontFamily: 'monospace' }}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                      />
                      <YAxis 
                        stroke="#94a3b8"
                        style={{ fontSize: 11, fontFamily: 'monospace' }}
                        domain={['auto', 'auto']}
                      />
                      <Tooltip
                        contentStyle={{ 
                          backgroundColor: '#000', 
                          border: '1px solid rgba(251, 191, 36, 0.3)',
                          borderRadius: 8,
                          fontFamily: 'monospace'
                        }}
                        labelStyle={{ color: '#fbbf24' }}
                      />
                      <Legend 
                        wrapperStyle={{ fontFamily: 'monospace', fontSize: 12 }}
                      />
                      
                      {/* Candlestick representation via Area */}
                      <Area
                        type="monotone"
                        dataKey="close"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        fill="url(#colorPrice)"
                        name="Price"
                      />
                      
                      {showMA && (
                        <>
                          <Line
                            type="monotone"
                            dataKey="ma20"
                            stroke="#3b82f6"
                            strokeWidth={1.5}
                            dot={false}
                            name="MA(20)"
                          />
                          <Line
                            type="monotone"
                            dataKey="ma50"
                            stroke="#8b5cf6"
                            strokeWidth={1.5}
                            dot={false}
                            name="MA(50)"
                          />
                        </>
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* Volume Chart */}
                <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-4">
                  <div className="text-xs text-amber-400 font-mono mb-2 uppercase">Volume</div>
                  <ResponsiveContainer width="100%" height={120}>
                    <ComposedChart data={chartData.data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis 
                        dataKey="timestamp" 
                        stroke="#94a3b8"
                        style={{ fontSize: 10, fontFamily: 'monospace' }}
                        hide
                      />
                      <YAxis 
                        stroke="#94a3b8"
                        style={{ fontSize: 10, fontFamily: 'monospace' }}
                        width={60}
                      />
                      <Tooltip
                        contentStyle={{ 
                          backgroundColor: '#000', 
                          border: '1px solid rgba(251, 191, 36, 0.3)',
                          borderRadius: 8,
                          fontFamily: 'monospace'
                        }}
                      />
                      <Bar
                        dataKey="volume"
                        fill="#10b981"
                        opacity={0.6}
                        name="Volume"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* RSI Chart */}
                {showRSI && (
                  <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-4">
                    <div className="text-xs text-amber-400 font-mono mb-2 uppercase">RSI (14)</div>
                    <ResponsiveContainer width="100%" height={120}>
                      <ComposedChart data={chartData.data}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis 
                          dataKey="timestamp" 
                          stroke="#94a3b8"
                          style={{ fontSize: 10, fontFamily: 'monospace' }}
                          hide
                        />
                        <YAxis 
                          stroke="#94a3b8"
                          style={{ fontSize: 10, fontFamily: 'monospace' }}
                          domain={[0, 100]}
                          width={40}
                        />
                        <Tooltip
                          contentStyle={{ 
                            backgroundColor: '#000', 
                            border: '1px solid rgba(251, 191, 36, 0.3)',
                            borderRadius: 8,
                            fontFamily: 'monospace'
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="rsi"
                          stroke="#a855f7"
                          strokeWidth={2}
                          dot={false}
                          name="RSI"
                        />
                        {/* Overbought/Oversold lines */}
                        <Line
                          type="monotone"
                          dataKey={() => 70}
                          stroke="#ef4444"
                          strokeWidth={1}
                          strokeDasharray="5 5"
                          dot={false}
                          name="Overbought"
                        />
                        <Line
                          type="monotone"
                          dataKey={() => 30}
                          stroke="#10b981"
                          strokeWidth={1}
                          strokeDasharray="5 5"
                          dot={false}
                          name="Oversold"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-3">
                    <div className="text-xs text-slate-400 font-mono mb-1">24h Volume</div>
                    <div className="text-lg text-amber-400 font-mono font-bold">
                      {chartData.volume_24h?.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-3">
                    <div className="text-xs text-slate-400 font-mono mb-1">High</div>
                    <div className="text-lg text-emerald-400 font-mono font-bold">
                      ${Math.max(...chartData.data.map(d => d.high)).toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-slate-950/50 rounded-lg border border-amber-500/20 p-3">
                    <div className="text-xs text-slate-400 font-mono mb-1">Low</div>
                    <div className="text-lg text-rose-400 font-mono font-bold">
                      ${Math.min(...chartData.data.map(d => d.low)).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-96 flex items-center justify-center text-slate-500">
                No chart data available
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    );
  };

  if (compact) {
    return (
      <>
        <AnimatePresence>
          <FullChart />
        </AnimatePresence>
        
        <Card className="bg-gradient-to-r from-slate-900 to-slate-800 border-amber-500/20 shadow-xl">
          <CardHeader className="pb-3 bg-gradient-to-r from-amber-500/5 to-orange-500/5 border-b border-amber-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded">
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full animate-pulse shadow-lg shadow-emerald-400/50" />
                  <span className="text-amber-400 font-mono text-xs font-bold tracking-wider">LIVE</span>
                </div>
                <CardTitle className="text-sm text-amber-400 font-bold tracking-wide uppercase">
                  Market Intelligence
                </CardTitle>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setShowAlertManager(!showAlertManager)}
                className="h-7 text-xs"
              >
                <Bell className={`w-3 h-3 ${userAlerts.length > 0 ? 'text-amber-400' : 'text-slate-500'}`} />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-3 max-h-96 overflow-y-auto">
            <AnimatePresence>
              {showAlertManager && currentUser && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <AlertManager user={currentUser} />
                </motion.div>
              )}
            </AnimatePresence>

            {isLoading ? (
              <div className="space-y-2">
                {[1, 2].map(i => (
                  <div key={i} className="animate-pulse h-12 bg-slate-800/50 rounded-lg" />
                ))}
              </div>
            ) : (
              <>
                {/* Flash Alerts - Compact */}
                {filterData(data?.flash_alerts)?.slice(0, 2).map((alert, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-3 bg-black/40 border-l-2 border-red-500 rounded-lg"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-bold text-amber-400 font-mono">{alert.ticker}</span>
                          <Badge className="bg-red-500/20 text-red-400 text-xs">ALERT</Badge>
                        </div>
                        <p className="text-xs text-white/80 line-clamp-2">{alert.headline}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}

                {/* Sentiment Snapshot - Compact */}
                {data?.sentiment && (
                  <div className="p-3 bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-lg border border-amber-500/20">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-amber-400 mb-1">Market Mood</div>
                        <div className={`text-sm font-bold ${getMoodConfig(data.sentiment.market_mood).color}`}>
                          {getMoodConfig(data.sentiment.market_mood).label}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-400 mb-1">VIX</div>
                        <div className="text-sm font-bold text-amber-400">{data.sentiment.vix_level}</div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <AnimatePresence>
        <FullChart />
      </AnimatePresence>
      
      <Card className="bg-black border-amber-500/20 shadow-2xl">
        <CardHeader className="pb-3 bg-gradient-to-r from-amber-500/5 to-orange-500/5 border-b border-amber-500/20">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div className="relative px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded">
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full animate-pulse shadow-lg shadow-emerald-400/50" />
              <span className="text-amber-400 font-mono text-xs font-bold tracking-wider">LIVE</span>
            </div>
            <CardTitle className="text-base text-amber-400 font-bold tracking-wide uppercase">
              Bloomberg Terminal
            </CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowAlertManager(!showAlertManager)}
              className="h-7 text-xs border border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50"
            >
              <Bell className={`w-3 h-3 ${userAlerts.length > 0 ? 'text-amber-400' : 'text-slate-500'}`} />
              {userAlerts.length > 0 && (
                <span className="ml-1 text-xs font-mono">{userAlerts.length}</span>
              )}
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowFilters(!showFilters)}
              className="h-7 text-xs border border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50"
            >
              <Filter className={`w-3 h-3 ${(filterAsset !== 'all' || filterImpact !== 'all' || filterSentiment !== 'all' || sortBy !== 'time') ? 'text-amber-400' : 'text-slate-500'}`} />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-7 text-xs border border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50"
            >
              <RefreshCw className={`w-3 h-3 text-amber-400 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="space-y-2 pt-2">
                <div>
                  <div className="text-xs text-amber-400 mb-1 font-mono">ASSET</div>
                  <div className="flex flex-wrap gap-1">
                    {assetClasses.map(ac => (
                      <Button key={ac} variant={filterAsset === ac ? 'default' : 'ghost'} size="sm"
                        onClick={() => setFilterAsset(ac)} className={`h-6 text-xs px-2 ${filterAsset === ac ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : ''}`}>
                        {ac}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-amber-400 mb-1 font-mono">IMPACT</div>
                  <div className="flex flex-wrap gap-1">
                    {impactLevels.map(il => (
                      <Button key={il} variant={filterImpact === il ? 'default' : 'ghost'} size="sm"
                        onClick={() => setFilterImpact(il)} className={`h-6 text-xs px-2 ${filterImpact === il ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : ''}`}>
                        {il}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-amber-400 mb-1 font-mono">SENTIMENT</div>
                  <div className="flex flex-wrap gap-1">
                    {[{ v: 'all', l: 'All' }, { v: 'bullish', l: '📈 Bull' }, { v: 'bearish', l: '📉 Bear' }].map(({ v, l }) => (
                      <Button key={v} variant={filterSentiment === v ? 'default' : 'ghost'} size="sm"
                        onClick={() => setFilterSentiment(v)} className={`h-6 text-xs px-2 ${filterSentiment === v ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : ''}`}>
                        {l}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-amber-400 mb-1 font-mono">SORT</div>
                  <div className="flex flex-wrap gap-1">
                    {[{ v: 'time', l: '🕐 Latest' }, { v: 'impact', l: '⚡ Impact' }, { v: 'confidence', l: '🎯 Conf' }, { v: 'change', l: '📊 Change' }].map(({ v, l }) => (
                      <Button key={v} variant={sortBy === v ? 'default' : 'ghost'} size="sm"
                        onClick={() => setSortBy(v)} className={`h-6 text-xs px-2 ${sortBy === v ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : ''}`}>
                        {l}
                      </Button>
                    ))}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => { setFilterAsset('all'); setFilterImpact('all'); setFilterSentiment('all'); setSortBy('time'); }}
                  className="w-full h-6 text-xs">Clear Filters</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardHeader>

      <CardContent className="space-y-3 max-h-[700px] overflow-y-auto px-4">
        {/* Alert Manager */}
        <AnimatePresence>
          {showAlertManager && currentUser && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <AlertManager user={currentUser} />
            </motion.div>
          )}
        </AnimatePresence>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse h-16 bg-slate-800/50 rounded-lg" />
            ))}
          </div>
        ) : (
          <>
            {/* Advanced Sentiment Dashboard */}
            {data?.sentiment && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-gradient-to-br from-amber-500/5 via-orange-500/5 to-yellow-500/5 rounded-lg border-2 border-amber-500/30 shadow-xl"
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-amber-500/20">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-widest font-mono">Market Overview</span>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-emerald-400 font-mono">NYSE OPEN</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="p-2 bg-black/30 rounded border border-amber-500/20">
                    <span className="text-xs text-amber-400/70 uppercase font-mono">Sentiment</span>
                    <div className={`text-base font-bold font-mono ${getMoodConfig(data.sentiment.market_mood).color}`}>
                      {getMoodConfig(data.sentiment.market_mood).label}
                    </div>
                  </div>
                  <div className="p-2 bg-black/30 rounded border border-amber-500/20">
                    <span className="text-xs text-amber-400/70 uppercase font-mono">VIX Index</span>
                    <div className="text-base font-bold text-amber-400 font-mono">{data.sentiment.vix_level}</div>
                  </div>
                </div>

                {/* Sentiment Distribution */}
                {data.sentiment.bullish_percent !== undefined && (
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-emerald-400">Bull {data.sentiment.bullish_percent}%</span>
                      <span className="text-slate-400">Neutral {data.sentiment.neutral_percent}%</span>
                      <span className="text-rose-400">Bear {data.sentiment.bearish_percent}%</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden flex">
                      <div className="bg-emerald-500" style={{ width: `${data.sentiment.bullish_percent}%` }} />
                      <div className="bg-slate-500" style={{ width: `${data.sentiment.neutral_percent}%` }} />
                      <div className="bg-rose-500" style={{ width: `${data.sentiment.bearish_percent}%` }} />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {data.sentiment.trending_assets?.map((asset, i) => (
                    <Badge key={i} className="text-xs bg-amber-500/20 text-amber-400 border-2 border-amber-500/50 font-mono font-bold">
                      <Flame className="w-3 h-3 mr-1" />
                      {asset}
                    </Badge>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Flash Alerts with Advanced Data */}
            {filterData(data?.flash_alerts).length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-3 py-2 bg-red-500/10 border-l-4 border-red-500 rounded">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-red-400 animate-pulse" />
                    <span className="text-xs font-bold text-red-400 uppercase tracking-widest font-mono">Breaking News</span>
                  </div>
                  <span className="text-xs text-amber-400 font-mono bg-black/30 px-2 py-0.5 rounded border border-amber-500/30">{filterData(data?.flash_alerts).length}/{data?.flash_alerts?.length || 0}</span>
                </div>
                <AnimatePresence>
                  {filterData(data?.flash_alerts).map((alert, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="p-4 bg-black/40 border-l-4 border-red-500 rounded-lg hover:bg-black/60 transition-all relative border border-red-500/30 shadow-lg shadow-red-500/10"
                    >
                      <div className="absolute top-2 right-2 flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); shareAlert(alert); }} className="p-1 hover:bg-blue-500/20 rounded transition-colors" title="Share">
                          <Send className="w-4 h-4 text-blue-400" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); setChartView({ symbol: alert.ticker, type: 'alert' }); }} className="p-1 hover:bg-amber-500/20 rounded transition-colors" title="Chart">
                          <Maximize2 className="w-4 h-4 text-amber-400" />
                        </button>
                        <button onClick={() => toggleBookmark(`alert-${idx}`)}>
                          {bookmarked.has(`alert-${idx}`) ? <BookmarkCheck className="w-4 h-4 text-yellow-400" /> : <Bookmark className="w-4 h-4 text-slate-500 hover:text-slate-300" />}
                        </button>
                      </div>

                      <div className="flex items-start justify-between mb-2 pr-8">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-amber-400 font-mono">{alert.ticker}</span>
                          <span className="text-sm text-slate-300 font-mono bg-black/50 px-2 py-0.5 rounded border border-amber-500/30">{alert.current_price}</span>
                          <span className={`text-base font-bold font-mono ${alert.price_change_percent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {alert.price_change_percent >= 0 ? '▲' : '▼'} {alert.price_change_percent >= 0 ? '+' : ''}{alert.price_change_percent}%
                          </span>
                          <Badge className={getActionColor(alert.action) + ' font-mono font-bold'}>
                            {alert.action?.toUpperCase()}
                          </Badge>
                          {alert.probability_score && (
                            <Badge className="bg-purple-500/30 text-purple-300 text-xs font-mono border border-purple-500/50">
                              CONF: {alert.probability_score}%
                            </Badge>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-bold text-white mb-1.5">{alert.headline}</p>
                      <p className="text-xs text-slate-400 mb-2 leading-relaxed">{alert.catalyst}</p>

                      {(alert.stop_loss || alert.take_profit) && (
                        <div className="grid grid-cols-2 gap-2 p-2 bg-slate-900/50 rounded border border-slate-700/30">
                          {alert.stop_loss && (
                            <div>
                              <span className="text-xs text-rose-400">SL: </span>
                              <span className="text-xs text-slate-300">{alert.stop_loss}</span>
                            </div>
                          )}
                          {alert.take_profit && (
                            <div>
                              <span className="text-xs text-emerald-400">TP: </span>
                              <span className="text-xs text-slate-300">{alert.take_profit}</span>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">{alert.asset_class}</Badge>
                        <span className="text-xs text-slate-500">{alert.timestamp}</span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* Predictive AI Insights */}
            {data?.predictive_insights && data.predictive_insights.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-purple-500/10 border-l-4 border-purple-500 rounded">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-bold text-purple-400 uppercase tracking-widest font-mono">Quantitative Analysis</span>
                </div>
                {data.predictive_insights.map((insight, idx) => {
                  const directionConfig = getDirectionIcon(insight.direction);
                  const DirectionIcon = directionConfig.icon;
                  
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.1 }}
                      className="p-4 bg-black/40 rounded-lg border-2 border-purple-500/30 hover:border-purple-500/50 transition-all shadow-lg shadow-purple-500/10"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <DirectionIcon className={`w-4 h-4 ${directionConfig.color}`} />
                          <span className="text-sm font-bold text-white">{insight.asset}</span>
                          <Badge className={directionConfig.color + ' bg-slate-900/50'}>
                            {insight.direction}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={(e) => { e.stopPropagation(); sharePrediction(insight); }} className="p-1 hover:bg-blue-500/20 rounded transition-colors" title="Share">
                            <Send className="w-3.5 h-3.5 text-blue-400" />
                          </button>
                          <div className="text-right">
                            <div className={`text-xs font-bold ${insight.confidence_score >= 80 ? 'text-emerald-400' : insight.confidence_score >= 60 ? 'text-yellow-400' : 'text-slate-400'}`}>
                              {insight.confidence_score}%
                            </div>
                            <div className="text-xs text-slate-500">{insight.timeframe}</div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 mb-2">{insight.prediction}</p>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {insight.key_trigger && (
                          <div className="p-2 bg-blue-500/5 rounded border border-blue-500/20">
                            <span className="text-blue-400">Trigger: </span>
                            <span className="text-slate-300">{insight.key_trigger}</span>
                          </div>
                        )}
                        {insight.invalidation_level && (
                          <div className="p-2 bg-rose-500/5 rounded border border-rose-500/20">
                            <span className="text-rose-400">Invalid at: </span>
                            <span className="text-slate-300">{insight.invalidation_level}</span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Market Movers with Charts */}
            {filterData(data?.market_movers).length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-emerald-500/10 border-l-4 border-emerald-500 rounded">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-mono">Market Movers</span>
                </div>
                {filterData(data?.market_movers).map((mover, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <div 
                      onClick={() => toggleExpand(`mover-${idx}`)}
                      className="p-3 bg-black/40 rounded-lg border-2 border-amber-500/20 hover:border-amber-500/40 transition-all cursor-pointer shadow-lg"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            mover.change_percent >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10'
                          }`}>
                            {mover.change_percent >= 0 ? 
                              <TrendingUp className="w-5 h-5 text-emerald-400" /> : 
                              <TrendingDown className="w-5 h-5 text-rose-400" />
                            }
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-amber-400 font-mono">{mover.ticker}</span>
                              <MiniChart data={mover.price_history_5min} />
                              <button onClick={(e) => { e.stopPropagation(); shareMover(mover); }} className="p-1 hover:bg-blue-500/20 rounded transition-colors" title="Share">
                                <Send className="w-3.5 h-3.5 text-blue-400" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setChartView({ symbol: mover.ticker, type: 'mover' }); }} className="p-1 hover:bg-amber-500/20 rounded transition-colors" title="Chart">
                                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                              </button>
                            </div>
                            <span className="text-xs text-slate-400 font-mono">{mover.name}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className={`text-lg font-bold font-mono ${mover.change_percent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {mover.change_percent >= 0 ? '▲' : '▼'} {mover.change_percent >= 0 ? '+' : ''}{mover.change_percent}%
                            </div>
                            <div className="text-xs text-amber-400 font-mono bg-black/50 px-2 py-0.5 rounded border border-amber-500/30">{mover.current_price}</div>
                          </div>
                          {expandedItems.has(`mover-${idx}`) ? 
                            <ChevronUp className="w-4 h-4 text-slate-500" /> : 
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          }
                        </div>
                      </div>

                      <AnimatePresence>
                        {expandedItems.has(`mover-${idx}`) && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="pt-3 border-t border-slate-700/50 space-y-2">
                              <p className="text-xs text-slate-400">{mover.catalyst}</p>
                              
                              <div className="grid grid-cols-2 gap-2">
                                {mover.next_support && (
                                  <div className="p-2 bg-emerald-500/5 rounded border border-emerald-500/20">
                                    <span className="text-xs text-emerald-400">Support: </span>
                                    <span className="text-xs text-slate-300">{mover.next_support}</span>
                                  </div>
                                )}
                                {mover.next_resistance && (
                                  <div className="p-2 bg-rose-500/5 rounded border border-rose-500/20">
                                    <span className="text-xs text-rose-400">Resistance: </span>
                                    <span className="text-xs text-slate-300">{mover.next_resistance}</span>
                                  </div>
                                )}
                              </div>

                              {mover.correlation_note && (
                                <div className="p-2 bg-blue-500/5 rounded border border-blue-500/20">
                                  <span className="text-xs text-blue-400">Correlation: </span>
                                  <span className="text-xs text-slate-300">{mover.correlation_note}</span>
                                </div>
                              )}

                              <div className="flex items-center gap-2">
                                <Badge className="text-xs">{mover.momentum} momentum</Badge>
                                {mover.volume_surge_percent > 0 && (
                                  <Badge className="text-xs bg-purple-500/20 text-purple-400">
                                    Volume +{mover.volume_surge_percent}%
                                  </Badge>
                                )}
                                <Badge variant="outline" className="text-xs">{mover.asset_class}</Badge>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Correlation Matrix */}
            {data?.correlation_matrix && data.correlation_matrix.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-cyan-500/10 border-l-4 border-cyan-500 rounded">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-cyan-400 uppercase tracking-widest font-mono">Correlation Matrix</span>
                </div>
                {data.correlation_matrix.map((corr, idx) => (
                  <div key={idx} className="p-3 bg-black/40 rounded-lg border-2 border-cyan-500/30 shadow-lg shadow-cyan-500/10">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-cyan-400 font-mono">{corr.asset_pair}</span>
                      <Badge className={
                        corr.correlation_strength >= 0.7 ? 'bg-emerald-500/20 text-emerald-400' :
                        corr.correlation_strength >= 0.4 ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-slate-500/20 text-slate-400'
                      }>
                        {(corr.correlation_strength * 100).toFixed(0)}% corr
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 mb-1">{corr.insight}</p>
                    {corr.trade_opportunity && (
                      <p className="text-xs text-cyan-400">{corr.trade_opportunity}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Upcoming Catalysts */}
            {filterData(data?.upcoming_catalysts, 'asset_class').length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-yellow-500/10 border-l-4 border-yellow-500 rounded">
                  <Calendar className="w-4 h-4 text-yellow-400" />
                  <span className="text-xs font-bold text-yellow-400 uppercase tracking-widest font-mono">Economic Calendar</span>
                </div>
                {filterData(data?.upcoming_catalysts, 'asset_class').map((catalyst, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    className="p-4 bg-black/40 rounded-lg border-2 border-yellow-500/30 hover:border-yellow-500/50 transition-all shadow-lg shadow-yellow-500/10"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className="text-xs bg-yellow-900/30 text-yellow-400">{catalyst.asset}</Badge>
                        <Badge className={
                          catalyst.impact === 'high' ? 'bg-red-500/20 text-red-400' :
                          catalyst.impact === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-slate-500/20 text-slate-400'
                        }>
                          {catalyst.impact}
                        </Badge>
                        {catalyst.countdown_minutes !== undefined && catalyst.countdown_minutes < 120 && (
                          <Badge className="bg-red-500/20 text-red-400 animate-pulse">
                            <Clock className="w-3 h-3 mr-1" />
                            {catalyst.countdown_minutes}min
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-yellow-400 font-semibold">{catalyst.scheduled_time}</span>
                    </div>
                    
                    <h4 className="text-sm font-semibold text-white mb-2">{catalyst.event}</h4>
                    
                    {catalyst.historical_accuracy && (
                      <div className="p-2 bg-slate-900/50 rounded border border-slate-700/30 mb-2">
                        <span className="text-xs text-purple-400">Historical: </span>
                        <span className="text-xs text-slate-300">{catalyst.historical_accuracy}</span>
                      </div>
                    )}

                    {catalyst.pre_positioning && (
                      <div className="p-2 bg-blue-500/5 rounded border border-blue-500/20 mb-2">
                        <span className="text-xs text-blue-400">Pre-Position: </span>
                        <span className="text-xs text-slate-300">{catalyst.pre_positioning}</span>
                      </div>
                    )}
                    
                    {catalyst.trade_setup && (
                      <div className="p-2 bg-emerald-500/5 rounded border border-emerald-500/20">
                        <span className="text-xs text-emerald-400">Setup: </span>
                        <span className="text-xs text-slate-300">{catalyst.trade_setup}</span>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
    </>
  );
}