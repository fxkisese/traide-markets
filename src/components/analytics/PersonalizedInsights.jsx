import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Target, TrendingUp, AlertCircle } from 'lucide-react';

export default function PersonalizedInsights({ trades = [], account = null }) {
  const { data: insights, isLoading } = useQuery({
    queryKey: ['personalized-insights', trades.length, account?.id],
    queryFn: async () => {
      if (trades.length === 0) return null;
      
      const recentTrades = trades.slice(0, 20).map(t => ({
        symbol: t.symbol,
        direction: t.direction,
        pnl: t.pnl,
        setup_type: t.setup_type,
        win: t.win,
        entry_date: t.entry_date
      }));

      const symbols = [...new Set(trades.map(t => t.symbol).filter(Boolean))];
      
      const result = await InvokeLLM({
        prompt: `As a personalized AI trading advisor, analyze this trader's portfolio and trading history.

Recent trades: ${JSON.stringify(recentTrades)}
Traded symbols: ${symbols.join(', ')}

Provide:
1. Personalized market opportunities based on their trading style and symbols
2. Risk warnings specific to their portfolio
3. Relevant news and events for their traded assets
4. Strategic recommendations

Focus on actionable, personalized insights.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            opportunities: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  relevance: { type: "string" }
                }
              }
            },
            warnings: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  severity: { type: "string" }
                }
              }
            },
            relevant_news: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  headline: { type: "string" },
                  impact: { type: "string" },
                  affected_symbols: {
                    type: "array",
                    items: { type: "string" }
                  }
                }
              }
            },
            recommendations: {
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });
      
      return result;
    },
    enabled: trades.length > 0,
    staleTime: 1000 * 60 * 10, // Refresh every 10 minutes
    refetchInterval: 1000 * 60 * 10
  });

  if (trades.length === 0) {
    return null;
  }

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
            Personalized Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse p-3 bg-slate-800/50 rounded-lg">
              <div className="h-4 bg-slate-700 rounded mb-2"></div>
              <div className="h-3 bg-slate-700 rounded"></div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!insights) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Opportunities */}
      {insights.opportunities?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <Target className="w-5 h-5 text-emerald-400" />
              Market Opportunities
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.opportunities.slice(0, 3).map((opp, idx) => (
              <div key={idx} className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                  <Badge className="bg-emerald-500/20 text-emerald-400 text-xs">
                    {opp.relevance}
                  </Badge>
                </div>
                <p className="text-xs text-slate-300">{opp.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Warnings */}
      {insights.warnings?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <AlertCircle className="w-5 h-5 text-amber-400" />
              Risk Warnings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.warnings.slice(0, 3).map((warning, idx) => (
              <div key={idx} className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-sm font-bold text-white">{warning.title}</h4>
                  <Badge className="bg-amber-500/20 text-amber-400 text-xs">
                    {warning.severity}
                  </Badge>
                </div>
                <p className="text-xs text-slate-300">{warning.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Relevant News */}
      {insights.relevant_news?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <TrendingUp className="w-5 h-5 text-blue-400" />
              News for Your Portfolio
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.relevant_news.slice(0, 3).map((news, idx) => (
              <div key={idx} className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
                <h4 className="text-sm font-bold text-white mb-2">{news.headline}</h4>
                <div className="flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {news.affected_symbols?.map((symbol, i) => (
                      <Badge key={i} variant="outline" className="text-xs text-white">
                        {symbol}
                      </Badge>
                    ))}
                  </div>
                  <Badge className={`text-xs ${
                    news.impact?.toLowerCase().includes('positive') ? 'bg-emerald-500/20 text-emerald-400' :
                    news.impact?.toLowerCase().includes('negative') ? 'bg-rose-500/20 text-rose-400' :
                    'bg-slate-500/20 text-slate-400'
                  }`}>
                    {news.impact}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {insights.recommendations?.length > 0 && (
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <Sparkles className="w-5 h-5 text-purple-400" />
              AI Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {insights.recommendations.slice(0, 4).map((rec, idx) => (
              <div key={idx} className="flex items-start gap-2 text-sm">
                <span className="text-purple-400 mt-0.5">•</span>
                <span className="text-slate-300">{rec}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}