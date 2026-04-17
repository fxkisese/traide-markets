import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import MarketScanner from '../components/MarketScannerOS';
import TradeCoach from '../components/TradeCoachOS';
import PsychologyAnalyzer from '../components/PsychologyAnalyzerOS';
import StrategyDetector from '../components/StrategyDetectorOS';
import WeeklyReport from '../components/WeeklyReportOS';
import SkillIndex from '../components/SkillIndexOS';
import {
  Radar, Zap, Brain, FileText, Trophy,
  Activity, TrendingUp
} from 'lucide-react';

const TABS = [
  { id: 'scanner',    label: 'Market Scanner',     icon: Radar,       color: 'text-emerald-400', border: 'border-emerald-500/40', bg: 'bg-emerald-950/20' },
  { id: 'coach',      label: 'Trade Coach',         icon: Zap,         color: 'text-blue-400',    border: 'border-blue-500/40',    bg: 'bg-blue-950/20' },
  { id: 'psychology', label: 'Psychology',          icon: Brain,       color: 'text-purple-400',  border: 'border-purple-500/40',  bg: 'bg-purple-950/20' },
  { id: 'strategy',   label: 'Strategy Detector',  icon: TrendingUp,  color: 'text-amber-400',   border: 'border-amber-500/40',   bg: 'bg-amber-950/20' },
  { id: 'report',     label: 'Weekly Report',       icon: FileText,    color: 'text-cyan-400',    border: 'border-cyan-500/40',    bg: 'bg-cyan-950/20' },
  { id: 'skill',      label: 'Skill Index',         icon: Trophy,      color: 'text-rose-400',    border: 'border-rose-500/40',    bg: 'bg-rose-950/20' },
];

export default function TradingOSPage() {
  const [activeTab, setActiveTab] = useState('scanner');
  const [currentUser, setCurrentUser] = useState(null);
  // User is available from useAuth() hook - no useEffect needed

  const { data: accounts = [] } = useQuery({
    queryKey: ['os-accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }),
    enabled: !!currentUser?.email,
    initialData: []
  });

  const { data: trades = [] } = useQuery({
    queryKey: ['os-trades', currentUser?.email, accounts.map(a => a.id).join(',')],
    queryFn: async () => {
      const t = await entities.Trade.list('-created_date');
      return t.filter(tr => accounts.some(a => a.id === tr.account_id));
    },
    enabled: !!currentUser?.email && accounts.length > 0,
    initialData: []
  });

  const closedTrades = trades.filter(t => t.status === 'closed');
  const activeTab_ = TABS.find(t => t.id === activeTab);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · AI Operating System</p>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Trading OS
          </h1>
          <p className="text-[10px] text-slate-600 mt-1 font-mono">
            {closedTrades.length} trades · {accounts.length} accounts · AI-powered intelligence layer
          </p>
        </div>
        {/* System status pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { label: 'Market Intelligence', dot: 'bg-emerald-500' },
            { label: 'Trade Engine', dot: 'bg-blue-500' },
            { label: 'Behavioral AI', dot: 'bg-purple-500' },
          ].map(s => (
            <div key={s.label} className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-sm">
              <div className={`w-1.5 h-1.5 rounded-full ${s.dot} animate-pulse`} />
              <span className="text-[9px] text-slate-500 uppercase tracking-widest">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1.5 flex-wrap border-b border-slate-800/60 pb-0">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[10px] uppercase tracking-widest border-b-2 -mb-px transition-all ${
                isActive
                  ? `border-current ${tab.color}`
                  : 'border-transparent text-slate-600 hover:text-slate-400'
              }`}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'scanner'    && <MarketScanner trades={closedTrades} accounts={accounts} />}
        {activeTab === 'coach'      && <TradeCoach trades={closedTrades} accounts={accounts} />}
        {activeTab === 'psychology' && <PsychologyAnalyzer trades={trades} />}
        {activeTab === 'strategy'   && <StrategyDetector trades={closedTrades} />}
        {activeTab === 'report'     && <WeeklyReport trades={closedTrades} accounts={accounts} />}
        {activeTab === 'skill'      && <SkillIndex trades={closedTrades} accounts={accounts} />}
      </div>
    </div>
  );
}