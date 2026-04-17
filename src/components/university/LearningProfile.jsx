import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, AlertCircle, Target, Award } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

export default function LearningProfile({ userProgress = [], trades = [], currentUser }) {
  const { data: aiRecommendations, isLoading, error: aiError } = useQuery({
    queryKey: ['learning-recommendations', currentUser?.email, trades.length],
    queryFn: async () => {
      if (!currentUser || trades.length === 0) return null;
      
      const closedTrades = trades.filter(t => t.status === 'closed');
      const winRate = closedTrades.length > 0 
        ? (closedTrades.filter(t => t.pnl > 0).length / closedTrades.length) * 100 
        : 0;
      
      const res = await InvokeLLM({
        prompt: `You are a trading educator analyzing a trader's performance.

User stats:
- Total trades: ${trades.length}
- Win rate: ${winRate.toFixed(1)}%
- Common mistakes: ${trades.slice(0, 10).map(t => t.mistakes).filter(Boolean).join(', ') || 'None logged'}
- Common emotions: ${trades.slice(0, 10).flatMap(t => t.emotions || []).join(', ') || 'None logged'}

Identify 3 critical weak areas and recommend specific lessons to study.

For each weak area provide:
- weak_area (concise description)
- severity (high/medium/low)
- recommended_lesson (specific topic to study)
- reason (why this will help)`,
        response_json_schema: {
          type: 'object',
          properties: {
            weak_areas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  weak_area: { type: 'string' },
                  severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                  recommended_lesson: { type: 'string' },
                  reason: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res.weak_areas || [];
    },
    enabled: !!currentUser && trades.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const completedLessons = userProgress.filter(p => p.status === 'completed').length;
  const avgScore = userProgress.length > 0
    ? userProgress.reduce((sum, p) => sum + (p.score || 0), 0) / userProgress.length
    : 0;

  if (!currentUser) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {/* Stats */}
      <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center gap-2 mb-2">
          <Award className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest">Progress</span>
        </div>
        <div className="text-2xl font-bold text-white">{completedLessons}</div>
        <div className="text-[10px] text-slate-600 mt-0.5">Lessons completed</div>
      </div>

      <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center gap-2 mb-2">
          <Target className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest">Avg Score</span>
        </div>
        <div className="text-2xl font-bold text-emerald-400">{avgScore.toFixed(0)}%</div>
        <div className="text-[10px] text-slate-600 mt-0.5">Quiz performance</div>
      </div>

      {/* AI Recommendations */}
      <IntegrationGate error={aiError}>
        <div className="md:col-span-2 p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[9px] text-slate-600 uppercase tracking-widest">AI Recommendations</span>
          </div>
          {isLoading ? (
            <div className="text-[9px] text-slate-700 animate-pulse">Analyzing your performance...</div>
          ) : !aiRecommendations || aiRecommendations.length === 0 ? (
            <div className="text-[10px] text-slate-600">Complete more trades to receive personalized learning recommendations.</div>
          ) : (
            <div className="space-y-2">
              {aiRecommendations.slice(0, 2).map((rec, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertCircle className={`w-3 h-3 flex-shrink-0 mt-0.5 ${
                    rec.severity === 'high' ? 'text-rose-400' : rec.severity === 'medium' ? 'text-amber-400' : 'text-slate-600'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-medium text-slate-300">{rec.recommended_lesson}</div>
                    <div className="text-[9px] text-slate-600">{rec.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </IntegrationGate>
    </div>
  );
}