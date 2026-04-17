import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';

function getLevel(pct) {
  if (pct >= 100) return { label: 'VIOLATED', color: 'bg-rose-600', text: 'text-rose-400', Icon: ShieldAlert };
  if (pct >= 90)  return { label: 'CRITICAL',  color: 'bg-rose-500',  text: 'text-rose-400',  Icon: ShieldAlert };
  if (pct >= 70)  return { label: 'WARNING',   color: 'bg-amber-500', text: 'text-amber-400', Icon: AlertTriangle };
  return                  { label: 'SAFE',      color: 'bg-emerald-500',text: 'text-emerald-400',Icon: CheckCircle2 };
}

export default function RuleBar({ label, usedValue, limit, prefix = '$', usagePct, note, invert = false }) {
  const pct = usagePct ?? (limit > 0 ? Math.min((Math.abs(usedValue) / limit) * 100, 100) : 0);
  const { label: lvlLabel, color, text, Icon } = getLevel(invert ? 100 - pct : pct);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className={`w-3 h-3 ${text}`} />
          <span className="text-[10px] text-slate-500 uppercase tracking-widest">{label}</span>
          <span className={`text-[8px] font-bold uppercase tracking-widest px-1 py-0.5 rounded-sm ${text} bg-slate-900`}>{lvlLabel}</span>
        </div>
        <div className="text-right">
          <span className={`text-[10px] font-mono font-semibold ${text}`}>
            {prefix}{Math.abs(usedValue).toFixed(2)}
          </span>
          <span className="text-[9px] text-slate-700 font-mono"> / {prefix}{limit.toFixed(2)}</span>
        </div>
      </div>
      <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      {note && <p className="text-[9px] text-slate-700 pl-0.5">{note}</p>}
    </div>
  );
}