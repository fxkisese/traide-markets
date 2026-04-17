import React from 'react';
import { Calendar } from 'lucide-react';

export default function EconomicCalendarWidget() {
  return (
    <div className="bg-[#0d1117] border border-slate-800 rounded-sm p-4">
      <div className="flex items-center gap-2 mb-3">
        <Calendar className="w-4 h-4 text-slate-400" />
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Economic Calendar</h3>
      </div>
      <div className="text-[10px] text-slate-600">
        <p>Key economic data releases coming this week</p>
      </div>
    </div>
  );
}
