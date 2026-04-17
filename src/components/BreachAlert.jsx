import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, XCircle } from 'lucide-react';

export default function BreachAlert({ account, trades, breachDetails }) {
  if (!breachDetails?.isBreached) return null;

  return (
    <Card className="bg-gradient-to-br from-rose-900/40 to-slate-900 border-rose-800/50">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <XCircle className="w-5 h-5 text-rose-400" />
          Account Breached
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-white font-semibold mb-1">
              {breachDetails.breachType === 'max_drawdown' && 'Maximum Drawdown Exceeded'}
              {breachDetails.breachType === 'daily_drawdown' && 'Daily Drawdown Limit Exceeded'}
              {breachDetails.breachType === 'trailing_drawdown' && 'Trailing Drawdown Exceeded'}
            </p>
            <p className="text-sm text-slate-300">
              {breachDetails.message}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-rose-800/30">
          <div>
            <div className="text-xs text-rose-400/70">Current Drawdown</div>
            <div className="text-lg font-bold text-rose-400">
              {breachDetails.currentDrawdown?.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-xs text-rose-400/70">Limit</div>
            <div className="text-lg font-bold text-white">
              {breachDetails.limit?.toFixed(2)}%
            </div>
          </div>
        </div>

        {breachDetails.recommendations && (
          <div className="p-3 bg-rose-950/30 rounded-lg border border-rose-800/20">
            <div className="text-xs text-rose-400 font-medium mb-2">Recommendations</div>
            <ul className="space-y-1 text-xs text-slate-300">
              {breachDetails.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-rose-400">•</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}