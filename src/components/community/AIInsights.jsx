import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, TrendingUp, MessageSquare, Target, BarChart3 } from 'lucide-react';

export default function AIInsights({ posts }) {
  const { data: insights, isLoading } = useQuery({
    queryKey: ['ai-insights', posts.length],
    queryFn: async () => {
      if (posts.length === 0) return null;
      
      const postsSample = posts.slice(0, 30).map(p => ({
        content: p.content,
        trade_id: p.trade_id,
        created_date: p.created_date
      }));

      const result = await InvokeLLM({
        prompt: `Analyze these trading community posts and provide:
1. Top 3 trending topics/discussion themes
2. Most discussed assets/symbols
3. Overall market sentiment (Bullish/Bearish/Neutral)
4. Common strategies being discussed

Posts data: ${JSON.stringify(postsSample)}

Return structured analysis.`,
        response_json_schema: {
          type: "object",
          properties: {
            trending_topics: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  topic: { type: "string" },
                  count: { type: "number" },
                  description: { type: "string" }
                }
              }
            },
            hot_assets: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  symbol: { type: "string" },
                  sentiment: { type: "string" },
                  mentions: { type: "number" }
                }
              }
            },
            overall_sentiment: {
              type: "object",
              properties: {
                direction: { type: "string" },
                confidence: { type: "string" },
                summary: { type: "string" }
              }
            },
            popular_strategies: {
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });

      return result;
    },
    enabled: posts.length > 0,
    staleTime: 1000 * 60 * 10, // Refresh every 10 minutes
    refetchInterval: 1000 * 60 * 10
  });

  const getSentimentColor = (sentiment) => {
    const lower = sentiment?.toLowerCase() || '';
    if (lower.includes('bullish')) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (lower.includes('bearish')) return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
  };

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <Brain className="w-5 h-5 text-purple-400 animate-pulse" />
            AI Community Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-slate-800 rounded mb-2 w-3/4"></div>
                <div className="h-3 bg-slate-800 rounded w-full"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!insights || posts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Overall Sentiment */}
      {insights.overall_sentiment && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <TrendingUp className="w-5 h-5 text-blue-400" />
              Market Sentiment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge className={getSentimentColor(insights.overall_sentiment.direction)}>
                  {insights.overall_sentiment.direction}
                </Badge>
                <span className="text-xs text-slate-400">
                  {insights.overall_sentiment.confidence} confidence
                </span>
              </div>
              <p className="text-sm text-slate-300">
                {insights.overall_sentiment.summary}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Trending Topics */}
      {insights.trending_topics?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <MessageSquare className="w-5 h-5 text-purple-400" />
              Trending Topics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.trending_topics.slice(0, 3).map((topic, idx) => (
              <div key={idx} className="border-b border-slate-800 last:border-0 pb-3 last:pb-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-xs text-white">
                    {topic.count} discussions
                  </Badge>
                  <span className="text-sm font-semibold text-white">{topic.topic}</span>
                </div>
                <p className="text-xs text-slate-400">{topic.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Hot Assets */}
      {insights.hot_assets?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <Target className="w-5 h-5 text-emerald-400" />
              Most Discussed Assets
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {insights.hot_assets.slice(0, 5).map((asset, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{asset.symbol}</span>
                  <Badge className={`text-xs ${getSentimentColor(asset.sentiment)}`}>
                    {asset.sentiment}
                  </Badge>
                </div>
                <span className="text-xs text-slate-500">{asset.mentions} mentions</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Popular Strategies */}
      {insights.popular_strategies?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <BarChart3 className="w-5 h-5 text-amber-400" />
              Popular Strategies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {insights.popular_strategies.slice(0, 6).map((strategy, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {strategy}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}