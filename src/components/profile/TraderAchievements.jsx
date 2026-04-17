import React from 'react';
import { Trophy, Star, Shield, Target, TrendingUp, BookOpen, Zap, Award } from 'lucide-react';

const ACHIEVEMENTS = [
  {
    id: 'first_trade', icon: Star, label: 'First Trade',
    desc: 'Logged your first trade', color: 'text-amber-400',
    check: (t) => t.filter(x => x.status === 'closed').length >= 1,
  },
  {
    id: '10_trades', icon: BookOpen, label: '10 Trades Logged',
    desc: 'Consistent journaling begins', color: 'text-blue-400',
    check: (t) => t.filter(x => x.status === 'closed').length >= 10,
  },
  {
    id: '100_trades', icon: Trophy, label: '100 Trades Logged',
    desc: 'Serious student of the market', color: 'text-purple-400',
    check: (t) => t.filter(x => x.status === 'closed').length >= 100,
  },
  {
    id: 'win_rate_60', icon: TrendingUp, label: 'Win Rate Master',
    desc: '>60% win rate on 20+ trades', color: 'text-emerald-400',
    check: (t) => {
      const c = t.filter(x => x.status === 'closed');
      if (c.length < 20) return false;
      return c.filter(x => (x.pnl || 0) > 0).length / c.length >= 0.6;
    },
  },
  {
    id: 'risk_discipline', icon: Shield, label: 'Risk Discipline',
    desc: '20 trades with checklist', color: 'text-blue-400',
    check: (t) => t.filter(x => x.checklist_completed?.length > 0).length >= 20,
  },
  {
    id: 'profitable_10', icon: Target, label: '10 Profitable Trades',
    desc: 'Building consistency', color: 'text-emerald-400',
    check: (t) => t.filter(x => (x.pnl || 0) > 0).length >= 10,
  },
  {
    id: 'big_rr', icon: Zap, label: 'High R:R Trader',
    desc: '5 trades with R:R ≥ 3', color: 'text-amber-400',
    check: (t) => t.filter(x => (x.rr_ratio || 0) >= 3).length >= 5,
  },
  {
    id: 'multi_setup', icon: Award, label: 'Strategy Variety',
    desc: 'Used 3+ different setups', color: 'text-purple-400',
    check: (t) => new Set(t.map(x => x.setup_type).filter(Boolean)).size >= 3,
  },
];

export default function TraderAchievements({ trades }) {
  const unlocked = ACHIEVEMENTS.filter(a => a.check(trades || []));
  const locked = ACHIEVEMENTS.filter(a => !a.check(trades || []));

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-amber-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Trader Achievements</h2>
        <span className="text-[9px] text-slate-700 ml-1">{unlocked.length}/{ACHIEVEMENTS.length} unlocked</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[...unlocked, ...locked].map(a => {
          const Icon = a.icon;
          const isUnlocked = unlocked.includes(a);
          return (
            <div key={a.id}
              className={`p-3 border rounded-sm text-center transition-all ${
                isUnlocked
                  ? 'bg-[#080c12] border-slate-700/60 hover:border-slate-600/60'
                  : 'bg-[#060a0f] border-slate-800/40 opacity-40'
              }`}>
              <div className={`w-8 h-8 rounded-sm border mx-auto mb-2 flex items-center justify-center ${
                isUnlocked ? 'border-slate-700/60 bg-slate-800/60' : 'border-slate-800/40 bg-slate-900/40'
              }`}>
                <Icon className={`w-4 h-4 ${isUnlocked ? a.color : 'text-slate-700'}`} />
              </div>
              <div className={`text-[9px] font-semibold mb-0.5 ${isUnlocked ? 'text-white' : 'text-slate-700'}`}>{a.label}</div>
              <div className="text-[8px] text-slate-700 leading-snug">{a.desc}</div>
              {isUnlocked && <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 mx-auto" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}