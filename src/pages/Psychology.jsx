import React from 'react';
import PsychologyDashboard from '../components/psychology/PsychologyDashboard';
import QuickCheckin from '../components/psychology/QuickCheckin';

export default function PsychologyPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Intelligence</p>
          <h1 className="text-xl font-bold text-white tracking-tight">Behavior Intelligence</h1>
        </div>
        <QuickCheckin compact />
      </div>
      <PsychologyDashboard />
    </div>
  );
}