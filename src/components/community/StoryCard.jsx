import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Zap, Bell, Flame } from 'lucide-react';
import { motion } from 'framer-motion';

export default function StoryCard({ data, isLoading }) {
  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-amber-500/30 overflow-hidden">
        <div className="p-4">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-slate-700 rounded w-1/2" />
            <div className="h-3 bg-slate-700 rounded w-3/4" />
            <div className="h-3 bg-slate-700 rounded w-2/3" />
          </div>
        </div>
      </Card>
    );
  }

  const getMoodConfig = (mood) => {
    switch (mood?.toLowerCase()) {
      case 'extreme_greed':
        return { color: 'emerald', gradient: 'from-emerald-500 to-green-600', emoji: '🚀' };
      case 'greed':
        return { color: 'green', gradient: 'from-green-500 to-emerald-600', emoji: '📈' };
      case 'neutral':
        return { color: 'slate', gradient: 'from-slate-500 to-slate-600', emoji: '➡️' };
      case 'fear':
        return { color: 'orange', gradient: 'from-orange-500 to-amber-600', emoji: '⚠️' };
      case 'extreme_fear':
        return { color: 'red', gradient: 'from-red-500 to-rose-600', emoji: '🔻' };
      default:
        return { color: 'slate', gradient: 'from-slate-500 to-slate-600', emoji: '➡️' };
    }
  };

  const moodConfig = getMoodConfig(data?.sentiment?.market_mood);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="bg-gradient-to-br from-black via-slate-950 to-black border-2 border-amber-500/30 overflow-hidden shadow-2xl hover:shadow-amber-500/20 transition-all">
        {/* Header with Live Badge */}
        <div className="relative bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-yellow-500/10 border-b border-amber-500/30 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full animate-pulse border-2 border-black" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-400 font-mono tracking-wide">MARKET INTEL</h3>
                <p className="text-xs text-slate-400">Real-time updates</p>
              </div>
            </div>
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50 text-xs font-mono">
              LIVE
            </Badge>
          </div>
        </div>

        {/* Market Sentiment Hero */}
        {data?.sentiment && (
          <div className={`bg-gradient-to-br ${moodConfig.gradient} p-6 relative overflow-hidden`}>
            <div className="absolute inset-0 bg-black/20" />
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs text-white/70 uppercase tracking-wider font-mono mb-1">Market Mood</p>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <span>{moodConfig.emoji}</span>
                    <span>{data.sentiment.market_mood.replace('_', ' ').toUpperCase()}</span>
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-xs text-white/70 uppercase tracking-wider font-mono mb-1">VIX</p>
                  <p className="text-2xl font-bold text-white font-mono">{data.sentiment.vix_level}</p>
                </div>
              </div>
              
              {/* Sentiment Bar */}
              {data.sentiment.bullish_percent !== undefined && (
                <div className="space-y-2">
                  <div className="h-2 bg-white/20 rounded-full overflow-hidden flex backdrop-blur-sm">
                    <div 
                      className="bg-emerald-400 transition-all" 
                      style={{ width: `${data.sentiment.bullish_percent}%` }}
                    />
                    <div 
                      className="bg-slate-400 transition-all" 
                      style={{ width: `${data.sentiment.neutral_percent}%` }}
                    />
                    <div 
                      className="bg-rose-400 transition-all" 
                      style={{ width: `${data.sentiment.bearish_percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-white/80 font-mono">
                    <span>🐂 {data.sentiment.bullish_percent}%</span>
                    <span>😐 {data.sentiment.neutral_percent}%</span>
                    <span>🐻 {data.sentiment.bearish_percent}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Flash Alerts */}
        {data?.flash_alerts && data.flash_alerts.length > 0 && (
          <div className="p-4 space-y-3 bg-gradient-to-b from-black/50 to-transparent">
            <div className="flex items-center gap-2 mb-2">
              <Bell className="w-4 h-4 text-red-400 animate-pulse" />
              <span className="text-xs font-bold text-red-400 uppercase tracking-widest font-mono">Breaking</span>
            </div>
            
            {data.flash_alerts.slice(0, 2).map((alert, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="p-3 bg-gradient-to-r from-red-500/10 to-transparent border-l-2 border-red-500 rounded-r-lg backdrop-blur-sm hover:from-red-500/20 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-amber-400 font-mono">{alert.ticker}</span>
                      <span className={`text-xs font-bold font-mono ${
                        alert.price_change_percent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {alert.price_change_percent >= 0 ? '↗' : '↘'} {alert.price_change_percent}%
                      </span>
                      {alert.probability_score && alert.probability_score > 70 && (
                        <Badge className="bg-purple-500/20 text-purple-300 text-xs border-0">
                          {alert.probability_score}%
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-white/90 line-clamp-2 leading-relaxed">{alert.headline}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Trending Assets */}
        {data?.sentiment?.trending_assets && (
          <div className="p-4 border-t border-amber-500/20 bg-gradient-to-b from-amber-500/5 to-transparent">
            <div className="flex items-center gap-2 mb-3">
              <Flame className="w-4 h-4 text-orange-400" />
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider font-mono">Trending</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.sentiment.trending_assets.slice(0, 5).map((asset, i) => (
                <Badge 
                  key={i} 
                  className="bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold hover:from-amber-500/30 hover:to-orange-500/30 transition-all cursor-pointer"
                >
                  {asset}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* AI Predictions Preview */}
        {data?.predictive_insights && data.predictive_insights.length > 0 && (
          <div className="p-4 border-t border-purple-500/20 bg-gradient-to-b from-purple-500/5 to-transparent">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider font-mono">AI Signals</span>
            </div>
            <div className="space-y-2">
              {data.predictive_insights.slice(0, 2).map((insight, i) => (
                <div key={i} className="flex items-center justify-between p-2 bg-slate-900/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    {insight.direction === 'bullish' ? (
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-rose-400" />
                    )}
                    <span className="text-xs text-white font-medium">{insight.asset}</span>
                  </div>
                  <Badge className={`text-xs ${
                    insight.confidence_score >= 80 ? 'bg-emerald-500/20 text-emerald-400' :
                    insight.confidence_score >= 60 ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-slate-500/20 text-slate-400'
                  } border-0`}>
                    {insight.confidence_score}%
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-3 border-t border-amber-500/20 bg-black/30">
          <p className="text-xs text-center text-slate-500 font-mono">
            Updated just now • Powered by AI
          </p>
        </div>
      </Card>
    </motion.div>
  );
}