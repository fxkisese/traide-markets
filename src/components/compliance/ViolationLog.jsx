import React from 'react';
import { format } from 'date-fns';
import { AlertTriangle, ShieldAlert } from 'lucide-react';

export default function ViolationLog({ violations }) {
  if (!violations || violations.length === 0) {
    return (
      <div className="flex items-center justify-center py-6">
        <p className="text-[10px] text-slate-800">No violations or warnings recorded.</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 max-h-60 overflow-y-auto">
      {violations.map((v, i) => {
        const isViolated = v.status === 'VIOLATED';
        return (
          <div key={i} className={`flex items-start gap-2 px-2.5 py-2 rounded-sm border ${
            isViolated ? 'border-rose-900/40 bg-rose-950/10' : 'border-amber-900/30 bg-amber-950/10'
          }`}>
            {isViolated
              ? <ShieldAlert className="w-3 h-3 text-rose-500 flex-shrink-0 mt-0.5" />
              : <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] font-semibold ${isViolated ? 'text-rose-400' : 'text-amber-400'}`}>{v.rule}</span>
                <span className="text-[9px] text-slate-700 font-mono flex-shrink-0">
                  {format(new Date(v.date), 'MMM d, HH:mm')}
                </span>
              </div>
              <div className="text-[9px] text-slate-600 font-mono mt-0.5">
                ${v.value.toFixed(2)} / ${v.limit.toFixed(2)} · {v.pct.toFixed(1)}% used
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}