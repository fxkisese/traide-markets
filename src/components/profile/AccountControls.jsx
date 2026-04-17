import React from 'react';
import { LogOut, Download, User, Shield } from 'lucide-react';

export default function AccountControls({ currentUser }) {
  const handleLogout = () => {
    if (confirm('End your session?')) { /* TODO: use signOut from useAuth */ };
  };

  const handleExport = () => {
    alert('Export feature — connects to your trade data. Coming soon.');
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-slate-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Account Controls</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Edit Profile', icon: User, action: () => {}, sub: 'Update identity', color: 'hover:border-blue-800/40' },
          { label: 'Security', icon: Shield, action: () => {}, sub: '2FA & sessions', color: 'hover:border-purple-800/40' },
          { label: 'Export Data', icon: Download, action: handleExport, sub: 'Download trades', color: 'hover:border-emerald-800/40' },
          { label: 'End Session', icon: LogOut, action: handleLogout, sub: 'Sign out now', color: 'hover:border-rose-800/40 hover:bg-rose-950/10' },
        ].map(a => {
          const Icon = a.icon;
          return (
            <button key={a.label} onClick={a.action}
              className={`p-4 bg-[#080c12] border border-slate-800/60 rounded-sm text-left group transition-all ${a.color}`}>
              <Icon className="w-4 h-4 text-slate-600 group-hover:text-slate-300 mb-2 transition-colors" />
              <div className="text-[11px] font-medium text-slate-400 group-hover:text-white transition-colors">{a.label}</div>
              <div className="text-[8px] text-slate-700 mt-0.5">{a.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}