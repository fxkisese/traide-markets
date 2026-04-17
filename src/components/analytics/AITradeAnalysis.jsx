import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { InvokeLLM } from '@/api/llm';
import { Brain, TrendingUp, TrendingDown, Lightbulb, Target, AlertCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function AITradeAnalysis({ trades, stats }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  const analyzeTrades = async () => {
    if (!trades || trades.length === 0) return;

    setLoading(true);
    try {
      // Prepare trade data for analysis
      const winningTrades = trades.filter(t => t.pnl > 0);
      const losingTrades = trades.filter(t => t.pnl < 0);

      const tradeData = {
        total_trades: trades.length,
        winning_trades: winningTrades.length,
        losing_trades: losingTrades.length,
        win_rate: stats.winRate,
        total_pnl: stats.totalPnl,
        profit_factor: stats.profitFactor,
        avg_win: winningTrades.length > 0 ? winningTrades.reduce((sum, t) => sum + t.pnl, 0) / winningTrades.length : 0,
        avg_loss: losingTrades.length > 0 ? Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0) / losingTrades.length) : 0,
        trades_by_type: trades.reduce((acc, t) => {
          acc[t.type] = (acc[t.type] || 0) + 1;
          return acc;
        }, {}),
        trades_by_asset: trades.reduce((acc, t) => {
          acc[t.asset] = (acc[t.asset] || 0) + 1;
          return acc;
        }, {}),
        sample_winning_trades: winningTrades.slice(0, 10).map(t => ({
          asset: t.asset,
          type: t.type,
          pnl: t.pnl,
          entry_reason: t.entry_reason,
          setup_type: t.setup_type,
          holding_period: t.exit_date && t.entry_date ? 
            Math.round((new Date(t.exit_date) - new Date(t.entry_date)) / (1000 * 60 * 60 * 24)) : null
        })),
        sample_losing_trades: losingTrades.slice(0, 10).map(t => ({
          asset: t.asset,
          type: t.type,
          pnl: t.pnl,
          entry_reason: t.entry_reason,
          setup_type: t.setup_type,
          holding_period: t.exit_date && t.entry_date ? 
            Math.round((new Date(t.exit_date) - new Date(t.entry_date)) / (1000 * 60 * 60 * 24)) : null
        }))
      };

      const prompt = `You are an expert trading analyst. Analyze the following trading performance data and provide deep insights:

${JSON.stringify(tradeData, null, 2)}

Please analyze and provide:
1. KEY PATTERNS: Identify patterns in winning vs losing trades (asset types, trade types, holding periods, setups)
2. STRENGTHS: What is the trader doing well?
3. WEAKNESSES: What are the main issues causing losses?
4. ACTIONABLE RECOMMENDATIONS: 3-5 specific, actionable improvements
5. RISK ASSESSMENT: Evaluate current risk management effectiveness
6. STRATEGY OPTIMIZATION: Suggest adjustments to improve performance

Be specific, data-driven, and actionable. Focus on insights that can immediately improve trading performance.`;

      const result = await InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            key_patterns: {
              type: "object",
              properties: {
                winning_traits: { type: "array", items: { type: "string" } },
                losing_traits: { type: "array", items: { type: "string" } }
              }
            },
            strengths: { type: "array", items: { type: "string" } },
            weaknesses: { type: "array", items: { type: "string" } },
            recommendations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  priority: { type: "string", enum: ["high", "medium", "low"] }
                }
              }
            },
            risk_assessment: {
              type: "object",
              properties: {
                score: { type: "number" },
                notes: { type: "string" }
              }
            },
            strategy_optimization: { type: "string" }
          }
        }
      });

      setAnalysis(result);
    } catch (error) {
      console.error('AI analysis failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            <CardTitle className="text-white">AI Trade Analysis</CardTitle>
          </div>
          <Button
            onClick={analyzeTrades}
            disabled={loading || !trades || trades.length === 0}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Analyze Trades
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {analysis && (
        <CardContent className="space-y-6">
          {/* Key Patterns */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-400" />
              Key Patterns
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                  <h4 className="font-semibold text-green-400">Winning Traits</h4>
                </div>
                <ul className="space-y-1">
                  {analysis.key_patterns?.winning_traits?.map((trait, idx) => (
                    <li key={idx} className="text-sm text-slate-300">• {trait}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingDown className="w-4 h-4 text-red-400" />
                  <h4 className="font-semibold text-red-400">Losing Traits</h4>
                </div>
                <ul className="space-y-1">
                  {analysis.key_patterns?.losing_traits?.map((trait, idx) => (
                    <li key={idx} className="text-sm text-slate-300">• {trait}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-lg font-semibold text-green-400 mb-2">Strengths</h3>
              <ul className="space-y-2">
                {analysis.strengths?.map((strength, idx) => (
                  <li key={idx} className="text-sm text-slate-300 bg-slate-800 p-2 rounded">
                    ✓ {strength}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-red-400 mb-2">Weaknesses</h3>
              <ul className="space-y-2">
                {analysis.weaknesses?.map((weakness, idx) => (
                  <li key={idx} className="text-sm text-slate-300 bg-slate-800 p-2 rounded">
                    ⚠ {weakness}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommendations */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-400" />
              Actionable Recommendations
            </h3>
            <div className="space-y-3">
              {analysis.recommendations?.map((rec, idx) => (
                <div key={idx} className="bg-slate-800 border border-slate-700 rounded-lg p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h4 className="font-semibold text-white">{rec.title}</h4>
                    <Badge 
                      className={
                        rec.priority === 'high' ? 'bg-red-600' :
                        rec.priority === 'medium' ? 'bg-yellow-600' :
                        'bg-blue-600'
                      }
                    >
                      {rec.priority}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-300">{rec.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Risk Assessment */}
          {analysis.risk_assessment && (
            <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-5 h-5 text-orange-400" />
                <h3 className="text-lg font-semibold text-white">Risk Assessment</h3>
                <Badge className="ml-auto bg-orange-600">
                  Score: {analysis.risk_assessment.score}/10
                </Badge>
              </div>
              <p className="text-sm text-slate-300">{analysis.risk_assessment.notes}</p>
            </div>
          )}

          {/* Strategy Optimization */}
          {analysis.strategy_optimization && (
            <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-purple-400 mb-2">Strategy Optimization</h3>
              <p className="text-sm text-slate-300">{analysis.strategy_optimization}</p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}