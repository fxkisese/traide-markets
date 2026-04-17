import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import BehaviorMetrics from './BehaviorMetrics';
import EmotionPnLHeatmap from './EmotionPnLHeatmap';
import TiltCurve from './TiltCurve';
import RuleBreaksPanel from './RuleBreaksPanel';
import RecoveryProtocol from './RecoveryProtocol';
import PsychologyCoachAI from './PsychologyCoachAI';
import QuickCheckin from './QuickCheckin';
import { format } from 'date-fns';
import { Brain } from 'lucide-react';

const EMOTION_COLORS = {
  calm: 'bg-blue-950/40 text-blue-400 border-blue-800/40',
  focused: 'bg-emerald-950/40 text-emerald-400 border-emerald-800/40',
  confident: 'bg-emerald-950/40 text-emerald-400 border-emerald-800/40',
  anxious: 'bg-amber-950/40 text-amber-400 border-amber-800/40',
  fomo: 'bg-orange-950/40 text-orange-400 border-orange-800/40',
  frustrated: 'bg-rose-950/40 text-rose-400 border-rose-800/40',
  fearful: 'bg-rose-950/40 text-rose-400 border-rose-800/40',
  tired: 'bg-slate-800/60 text-slate-400 border-slate-700/40',
  unlogged: 'bg-slate-900/40 text-slate-600 border-slate-800/40',
};

export default function PsychologyDashboard() {
  const [timeRange, setTimeRange] = useState('30d');
  const [currentUser, setCurrentUser] = useState(null);
  // User is available from useAuth() hook - no useEffect needed

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }),
    enabled: !!currentUser, initialData: []
  });

  const { data: emotionLogs = [] } = useQuery({
    queryKey: ['emotionLogs', currentUser?.email],
    queryFn: () => entities.EmotionLog.filter({ user_id: currentUser.id }, '-created_date', 200),
    enabled: !!currentUser, initialData: []
  });

  const { data: allTrades = [] } = useQuery({
    queryKey: ['trades', currentUser?.email, accounts.map(a => a.id).join(',')],
    queryFn: async () => {
      const trades = await entities.Trade.list('-created_date');
      return trades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser && accounts.length > 0, initialData: []
  });

  const cutoff = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : null;
  const filterDate = (items, key = 'date') => cutoff
    ? items.filter(i => new Date(i[key] || i.created_date) >= new Date(Date.now() - cutoff * 86400000))
    : items;

  const logs = filterDate(emotionLogs);
  const trades = filterDate(allTrades, 'entry_date');
  const closedTrades = trades.filter(t => t.status === 'closed');
  const recentLogs = [...emotionLogs].slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          {['7d', '30d', 'all'].map(r => (
            <button key={r} onClick={() => setTimeRange(r)}
              className={`px-2.5 py-1 text-[10px] border rounded-sm transition-all ${
                timeRange === r ? 'border-slate-600 text-slate-300' : 'border-slate-800 text-slate-700 hover:border-slate-700'
              }`}>
              {r === 'all' ? 'All Time' : r}
            </button>
          ))}
        </div>
      </div>

      {/* Recovery protocol (only shows on Medium/High tilt) */}
      <RecoveryProtocol trades={allTrades} logs={emotionLogs} />

      {/* Behavior metrics */}
      <BehaviorMetrics trades={allTrades} logs={emotionLogs} />

      {/* Heatmap + Tilt Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EmotionPnLHeatmap trades={closedTrades} logs={logs} />
        <TiltCurve trades={closedTrades} logs={logs} />
      </div>

      {/* Rule Breaks */}
      <RuleBreaksPanel trades={allTrades} />

      {/* Psychology Coach AI */}
      <PsychologyCoachAI trades={allTrades} logs={emotionLogs} />

      {/* Recent emotion log feed */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <div className="w-1 h-4 bg-slate-500 rounded-full" />
          <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Recent Emotion Logs</h2>
          <span className="text-[9px] text-slate-700 ml-1">{emotionLogs.length} total</span>
        </div>

        {recentLogs.length === 0 ? (
          <div className="p-8 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
            <Brain className="w-6 h-6 text-slate-800 mx-auto mb-2" />
            <div className="text-[10px] text-slate-700 mb-3">No emotion logs yet</div>
            <QuickCheckin />
          </div>
        ) : (
          <div className="space-y-1.5">
            {recentLogs.map(log => {
              const eClass = EMOTION_COLORS[log.pre_trade_emotion] || EMOTION_COLORS.unlogged;
              return (
                <div key={log.id} className="flex items-center gap-3 px-3 py-2.5 bg-[#080c12] border border-slate-800/60 rounded-sm hover:border-slate-700/60 transition-all">
                  <div className={`px-2 py-0.5 border rounded-sm text-[9px] font-medium capitalize flex-shrink-0 ${eClass}`}>
                    {log.pre_trade_emotion || 'unlogged'}
                  </div>
                  <div className={`text-[10px] font-mono font-bold flex-shrink-0 ${log.intensity >= 7 ? 'text-rose-400' : log.intensity >= 4 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {log.intensity}/10
                  </div>
                  {log.notes && <div className="text-[9px] text-slate-600 flex-1 truncate">{log.notes}</div>}
                  <div className="text-[8px] text-slate-700 font-mono flex-shrink-0 ml-auto">
                    {format(new Date(log.date || log.created_date), 'MMM d, h:mm a')}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}