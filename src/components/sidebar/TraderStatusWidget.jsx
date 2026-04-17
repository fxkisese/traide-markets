import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { Trophy, Shield, Target, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

function StatusRow({ icon: Icon, label, value, valueColor = 'text-white' }) {
  return (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-1.5">
        <Icon className="w-2.5 h-2.5 text-slate-600" />
        <span className="text-[9px] text-slate-600 uppercase tracking-widest">{label}</span>
      </div>
      <span className={`text-[10px] font-mono font-semibold ${valueColor}`}>{value}</span>
    </div>
  );
}

export default function TraderStatusWidget() {
  const [trades, setTrades] = useState([]);
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    entities.Trade.list('-created_date', 50).then(t => setTrades(t)).catch(() => {});
  }, [user]);

  const closedTrades = trades.filter(t => t.status === 'closed');
  const wins = closedTrades.filter(t => (t.pnl || 0) > 0).length;
  const winRate = closedTrades.length > 0 ? Math.round((wins / closedTrades.length) * 100) : 0;

  // Simple skill estimate: winRate + profit factor signal
  const totalPnl = closedTrades.reduce((s, t) => s + (t.pnl || 0), 0);
  const skillScore = Math.min(100, Math.max(0, Math.round(winRate * 0.5 + (totalPnl > 0 ? 20 : 0) + (closedTrades.length > 10 ? 10 : 0) + (closedTrades.length > 30 ? 15 : 0))));

  const topSetups = [...new Set(closedTrades.map(t => t.setup_type).filter(Boolean))];
  const activeStrategy = topSetups[0] || 'Not set';

  const riskColor = winRate >= 55 ? 'text-emerald-400' : winRate >= 40 ? 'text-amber-400' : 'text-rose-400';
  const skillColor = skillScore >= 70 ? 'text-emerald-400' : skillScore >= 45 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="mx-3 mb-2 bg-slate-800/40 border border-slate-700/40 rounded-sm">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-800/60 transition-colors"
      >
        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold">Trader Status</span>
        {collapsed ? <ChevronDown className="w-3 h-3 text-slate-700" /> : <ChevronUp className="w-3 h-3 text-slate-700" />}
      </button>

      {!collapsed && (
        <div className="px-3 pb-2.5 space-y-0.5">
          <StatusRow icon={Trophy} label="Skill Index" value={`${skillScore} / 100`} valueColor={skillColor} />
          <StatusRow icon={Shield} label="Win Rate" value={`${winRate}%`} valueColor={riskColor} />
          <StatusRow icon={Target} label="Active Strategy" value={activeStrategy.length > 16 ? activeStrategy.slice(0, 15) + '…' : activeStrategy} />
          <StatusRow icon={BookOpen} label="Trades Logged" value={closedTrades.length} />
        </div>
      )}
    </div>
  );
}