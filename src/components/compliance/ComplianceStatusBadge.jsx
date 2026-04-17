import React from 'react';
import { ShieldAlert, AlertTriangle, Trophy, Activity } from 'lucide-react';

const STATUS_CONFIG = {
  ACTIVE:   { color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', Icon: Activity },
  WARNING:  { color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/30',   Icon: AlertTriangle },
  'AT RISK':{ color: 'text-orange-400',  bg: 'bg-orange-500/10 border-orange-500/30',  Icon: ShieldAlert },
  VIOLATED: { color: 'text-rose-400',    bg: 'bg-rose-500/10 border-rose-500/30',    Icon: ShieldAlert },
  PASSED:   { color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/30',    Icon: Trophy },
};

export default function ComplianceStatusBadge({ status, large = false }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.ACTIVE;
  const { Icon } = cfg;
  return (
    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border ${cfg.bg}`}>
      <Icon className={`${large ? 'w-4 h-4' : 'w-3 h-3'} ${cfg.color}`} />
      <span className={`${large ? 'text-sm' : 'text-[10px]'} font-bold tracking-widest uppercase ${cfg.color}`}>{status}</span>
    </div>
  );
}