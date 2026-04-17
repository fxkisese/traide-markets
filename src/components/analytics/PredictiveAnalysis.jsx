import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Brain, Target } from 'lucide-react';

export default function PredictiveAnalysis({ symbols = [] }) {
  const { data: predictions, isLoading } = useQuery({
    queryKey: ['predictions', symbols.join(',')],
    queryFn: async () => {
      if (symbols.length === 0) return [];
      
      const topSymbols = symbols.slice(0, 5);
      
      const result = await InvokeLLM({
        prompt: `As an AI market analyst, provide short-term price movement predictions for these trading symbols: ${topSymbols.join(', ')}

For each symbol, analyze:
- Recent price action and trends
- Technical indicators
- Market sentiment
- News and events

Provide:
- Symbol name
- Prediction direction (Bullish/Bearish/Neutral)
- Confidence level (High/Medium/Low)
- Expected price movement percentage (next 24-48h)
- Key factors influencing the prediction
- Risk level (High/Medium/Low)

Use current market data and recent trends.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            predictions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  symbol: { type: "string" },
                  direction: { type: "string" },
                  confidence: { type: "string" },
                  expected_movement: { type: "string" },
                  key_factors: {
                    type: "array",
                    items: { type: "string" }
                  },
                  risk_level: { type: "string" }
                }
              }
            }
          }
        }
      });
      
      return result.predictions || [];
    },
    enabled: symbols.length > 0,
    staleTime: 1000 * 60 * 15, // Refresh every 15 minutes
    refetchInterval: 1000 * 60 * 15
  });

  const getDirectionConfig = (direction) => {
    const lower = direction?.toLowerCase() || '';
    if (lower.includes('bullish')) {
      return {
        icon: TrendingUp,
        color: 'text-emerald-400',
        bg: 'bg-emerald-500/10',
        border: 'border-emerald-500/20'
      };
    }
    if (lower.includes('bearish')) {
      return {
        icon: TrendingDown,
        color: 'text-rose-400',
        bg: 'bg-rose-500/10',
        border: 'border-rose-500/20'
      };
    }
    return {
      icon: Target,
      color: 'text-slate-400',
      bg: 'bg-slate-500/10',
      border: 'border-slate-500/20'
    };
  };

  if (symbols.length === 0) {
    return null;
  }

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <Brain className="w-5 h-5 text-purple-400 animate-pulse" />
            AI Predictive Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse p-3 bg-slate-800/50 rounded-lg">
              <div className="h-4 bg-slate-700 rounded mb-2 w-1/2"></div>
              <div className="h-3 bg-slate-700 rounded w-full"></div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!predictions || predictions.length === 0) {
    return null;
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <Brain className="w-5 h-5 text-purple-400" />
            AI Price Predictions
          </CardTitle>
          <Badge className="bg-purple-500/20 text-purple-400 text-xs">
            Next 24-48h
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {predictions.map((pred, idx) => {
          const config = getDirectionConfig(pred.direction);
          const Icon = config.icon;
          
          return (
            <div 
              key={idx}
              className={`p-4 rounded-lg border ${config.bg} ${config.border}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Icon className={`w-5 h-5 ${config.color}`} />
                  <div>
                    <div className="text-sm font-bold text-white">{pred.symbol}</div>
                    <div className="text-xs text-slate-400">{pred.expected_movement}</div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge className={`${config.color} text-xs`}>
                    {pred.direction}
                  </Badge>
                  <Badge variant="outline" className="text-xs text-white">
                    {pred.confidence} confidence
                  </Badge>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="text-xs text-slate-400">Key Factors:</div>
                <ul className="space-y-1">
                  {pred.key_factors?.slice(0, 3).map((factor, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className={config.color}>•</span>
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
                
                <div className="flex items-center justify-between pt-2 border-t border-slate-700">
                  <span className="text-xs text-slate-500">Risk Level:</span>
                  <Badge 
                    variant="outline" 
                    className={`text-xs ${
                      pred.risk_level?.toLowerCase().includes('high') ? 'text-rose-400' :
                      pred.risk_level?.toLowerCase().includes('medium') ? 'text-amber-400' :
                      'text-emerald-400'
                    }`}
                  >
                    {pred.risk_level}
                  </Badge>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}