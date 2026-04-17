import React, { useState, useEffect } from 'react';
import { computeTiltRisk } from '../psychology/psychologyEngine';
import { Shield, Clock, Lock, Zap, Check } from 'lucide-react';

function ToolToggle({ label, sub, active, onToggle, icon: Icon, activeClass = 'border-blue-700/50 bg-blue-950/20', activeIconClass = 'text-blue-400' }) {
  return (
    <button onClick={onToggle}
      className={`w-full flex items-center gap-2.5 p-2.5 border rounded-sm transition-all text-left ${
        active ? activeClass : 'border-slate-800/60 hover:border-slate-700/50'
      }`}>
      <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${active ? activeIconClass : 'text-slate-700'}`} />
      <div className="flex-1 min-w-0">
        <div className={`text-[10px] font-semibold ${active ? 'text-white' : 'text-slate-500'}`}>{label}</div>
        <div className="text-[8px] text-slate-700 truncate">{sub}</div>
      </div>
      <div className={`w-7 h-3.5 rounded-full flex-shrink-0 transition-all relative ${active ? `bg-${color}-600` : 'bg-slate-800'}`}>
        <div className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${active ? 'right-0.5' : 'left-0.5'}`} />
      </div>
    </button>
  );
}

export default function LiveCoachTools({ trades, emotionLogs, onSendPrompt }) {
  const [riskGovernor, setRiskGovernor] = useState(false);
  const [tiltLock, setTiltLock] = useState(false);
  const [checklistEnforce, setChecklistEnforce] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [cooldownTimer, setCooldownTimer] = useState(null);

  const tilt = computeTiltRisk(trades, emotionLogs);
  const isHighTilt = tilt === 'High';
  const isMediumTilt = tilt === 'Medium';

  useEffect(() => {
    if (cooldown > 0) {
      const t = setTimeout(() => setCooldown(c => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [cooldown]);

  const startCooldown = (secs) => setCooldown(secs);
  const mins = Math.floor(cooldown / 60);
  const secs = cooldown % 60;

  return (
    <div className="w-52 flex-shrink-0 border-l border-slate-800/60 bg-[#080c12] flex flex-col">
      <div className="px-3 py-3 border-b border-slate-800/60">
        <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Live Mode</div>
        <div className="text-xs font-bold text-white">Coach Tools</div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 [scrollbar-width:none]">

        {/* Tilt status */}
        <div className={`p-2.5 border rounded-sm ${
          isHighTilt ? 'border-rose-900/40 bg-rose-950/10' :
          isMediumTilt ? 'border-amber-900/40 bg-amber-950/10' :
          'border-slate-800/60'
        }`}>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Tilt Status</div>
          <div className={`flex items-center gap-1.5 text-[11px] font-bold ${
            isHighTilt ? 'text-rose-400' : isMediumTilt ? 'text-amber-400' : 'text-emerald-400'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${
              isHighTilt ? 'bg-rose-500' : isMediumTilt ? 'bg-amber-500' : 'bg-emerald-500'
            }`} />
            {tilt} Tilt
          </div>
        </div>

        {/* Cooldown timer */}
        {cooldown > 0 && (
          <div className="p-2.5 border border-amber-900/40 bg-amber-950/10 rounded-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <Clock className="w-3 h-3 text-amber-400" />
              <span className="text-[9px] text-amber-400 font-bold">Cooldown Active</span>
            </div>
            <div className="text-xl font-mono font-bold text-white">{mins}:{String(secs).padStart(2,'0')}</div>
            <div className="text-[8px] text-slate-700 mt-0.5">No trading until timer ends</div>
          </div>
        )}

        <div className="space-y-1.5">
          <ToolToggle label="Risk Governor" sub="Cap risk at target %" active={riskGovernor} onToggle={() => setRiskGovernor(v => !v)} icon={Shield} activeClass="border-blue-700/50 bg-blue-950/20" activeIconClass="text-blue-400" />
          <ToolToggle label="Tilt Lock" sub="Block entries in high tilt" active={tiltLock} onToggle={() => setTiltLock(v => !v)} icon={Lock} activeClass="border-rose-700/50 bg-rose-950/20" activeIconClass="text-rose-400" />
          <ToolToggle label="Checklist Enforce" sub="Required before every trade" active={checklistEnforce} onToggle={() => setChecklistEnforce(v => !v)} icon={Check} activeClass="border-emerald-700/50 bg-emerald-950/20" activeIconClass="text-emerald-400" />
        </div>

        {/* Quick actions */}
        <div className="border-t border-slate-800/60 pt-2 space-y-1.5">
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Quick Actions</div>
          <button onClick={() => startCooldown(120)}
            className="w-full py-2 text-[9px] border border-slate-800 rounded-sm text-slate-500 hover:border-amber-900/50 hover:text-amber-400 transition-all flex items-center justify-center gap-1.5">
            <Clock className="w-3 h-3" /> 2-min Cooldown
          </button>
          <button onClick={() => startCooldown(1800)}
            className="w-full py-2 text-[9px] border border-slate-800 rounded-sm text-slate-500 hover:border-amber-900/50 hover:text-amber-400 transition-all flex items-center justify-center gap-1.5">
            <Clock className="w-3 h-3" /> 30-min Lock
          </button>
          <button onClick={() => onSendPrompt('Generate my next session plan. What should I focus on, what to avoid, and what my risk limit should be.')}
            className="w-full py-2 text-[9px] border border-blue-800/40 rounded-sm text-blue-500 hover:border-blue-700/60 hover:text-blue-400 transition-all flex items-center justify-center gap-1.5">
            <Zap className="w-3 h-3" /> Session Plan
          </button>
          <button onClick={() => onSendPrompt('Give me a full pre-session briefing: market context, my current edge, my risk limits, and my top 1 focus for today.')}
            className="w-full py-2 text-[9px] border border-purple-800/40 rounded-sm text-purple-500 hover:border-purple-700/60 hover:text-purple-400 transition-all flex items-center justify-center gap-1.5">
            <Zap className="w-3 h-3" /> Pre-Session Brief
          </button>
        </div>
      </div>
    </div>
  );
}