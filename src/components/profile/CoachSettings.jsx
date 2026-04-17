import React from 'react';
import { Zap, Scale, Brain, Flame } from 'lucide-react';

const MODES = [
  { id: 'strict', label: 'Strict Coach', desc: 'Direct, no-nonsense feedback focused on rules and consistency.', icon: Flame, color: 'border-rose-800/40 hover:border-rose-700/60 text-rose-400' },
  { id: 'balanced', label: 'Balanced Mentor', desc: 'Mix of encouragement and honest critique.', icon: Scale, color: 'border-blue-800/40 hover:border-blue-700/60 text-blue-400' },
  { id: 'analytical', label: 'Analytical Assistant', desc: 'Data-driven breakdowns and pattern analysis.', icon: Brain, color: 'border-purple-800/40 hover:border-purple-700/60 text-purple-400' },
  { id: 'motivational', label: 'Motivational Coach', desc: 'Positive reinforcement and growth mindset focus.', icon: Zap, color: 'border-emerald-800/40 hover:border-emerald-700/60 text-emerald-400' },
];

export default function CoachSettings({ formData, setFormData }) {
  const current = formData.coach_mode || 'balanced';

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-purple-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Coach AI Personality</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {MODES.map(m => {
          const Icon = m.icon;
          const isActive = current === m.id;
          return (
            <button key={m.id} onClick={() => setFormData(p => ({ ...p, coach_mode: m.id }))}
              className={`p-4 border rounded-sm text-left transition-all ${
                isActive
                  ? `${m.color.split(' ')[0]} bg-slate-800/40 ${m.color.split(' ')[2]}`
                  : `border-slate-800/60 hover:border-slate-700/60`
              }`}>
              <div className="flex items-center gap-2 mb-1.5">
                <Icon className={`w-4 h-4 ${isActive ? m.color.split(' ')[2] : 'text-slate-600'}`} />
                <span className={`text-[11px] font-semibold ${isActive ? 'text-white' : 'text-slate-500'}`}>{m.label}</span>
                {isActive && <span className="ml-auto text-[8px] text-emerald-400 uppercase tracking-widest">Active</span>}
              </div>
              <p className="text-[9px] text-slate-600 leading-relaxed">{m.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}