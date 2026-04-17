import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import { computeCompliance } from '../components/compliance/complianceEngine';
import ComplianceStatusBadge from '../components/compliance/ComplianceStatusBadge';
import RuleBar from '../components/compliance/RuleBar';
import HealthScore from '../components/compliance/HealthScore';
import ViolationLog from '../components/compliance/ViolationLog';
import {
  ShieldCheck, TrendingUp, TrendingDown, Calendar, Target,
  AlertTriangle, Activity, ChevronDown, RefreshCw, Zap
} from 'lucide-react';

function Section({ title, icon: Icon, children, danger = false }) {
  return (
    <div className={`bg-[#0d1117] border rounded-sm p-4 ${danger ? 'border-rose-900/50' : 'border-slate-800/80'}`}>
      <div className="flex items-center gap-2 mb-4">
        {Icon && <Icon className={`w-3.5 h-3.5 ${danger ? 'text-rose-500' : 'text-slate-600'}`} />}
        <span className="text-[9px] text-slate-600 uppercase tracking-widest font-medium">{title}</span>
      </div>
      {children}
    </div>
  );
}

function StatCell({ label, value, sub, color = 'text-white' }) {
  return (
    <div>
      <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">{label}</div>
      <div className={`text-base font-bold font-mono ${color}`}>{value}</div>
      {sub && <div className="text-[9px] text-slate-700 mt-0.5">{sub}</div>}
    </div>
  );
}

function ProbabilityMeter({ probability }) {
  const color = probability >= 60 ? '#10b981' : probability >= 35 ? '#f59e0b' : '#ef4444';
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[9px] text-slate-600 uppercase tracking-widest">Challenge Pass Probability</span>
        <span className="text-sm font-bold font-mono" style={{ color }}>{probability}%</span>
      </div>
      <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${probability}%`, background: color }}
        />
      </div>
      <p className="text-[9px] text-slate-700">
        {probability >= 60 ? 'On track — maintain discipline and risk management.'
          : probability >= 35 ? 'Marginal — reduce risk and focus on high-quality setups.'
          : 'Unlikely — requires consistent profitable sessions to recover.'}
      </p>
    </div>
  );
}

export default function CompliancePage() {
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [showViolations, setShowViolations] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('selectedAccountId');
    if (stored) setSelectedAccountId(stored);
  }, []);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => entities.Account.list('-created_date'),
    initialData: [],
  });

  const { data: allTrades = [], refetch, isFetching } = useQuery({
    queryKey: ['compliance-trades'],
    queryFn: () => entities.Trade.list('-entry_date'),
    initialData: [],
    refetchInterval: 30000,
  });

  const propAccounts = accounts.filter(a => a.demo_type === 'prop' || a.demo_type === '2phase');
  const selectedAccount = accounts.find(a => a.id === selectedAccountId);
  const trades = selectedAccountId ? allTrades.filter(t => t.account_id === selectedAccountId) : [];

  const effectiveAccount = selectedAccount;

  const isPropAccount = effectiveAccount?.demo_type === 'prop' || effectiveAccount?.demo_type === '2phase';

  // ── Guard: no prop account ──
  if (!selectedAccount || !isPropAccount) {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Compliance</p>
          <h1 className="text-xl font-bold text-white">Rule Engine</h1>
        </div>

        {/* Account selector */}
        {accounts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {accounts.map(a => (
              <button key={a.id}
                onClick={() => { setSelectedAccountId(a.id); localStorage.setItem('selectedAccountId', a.id); }}
                className={`px-3 py-1.5 text-xs border rounded-sm transition-all font-mono ${
                  selectedAccountId === a.id
                    ? 'border-blue-500/60 bg-blue-500/10 text-blue-400'
                    : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-300'
                }`}>{a.name}</button>
            ))}
          </div>
        )}

        <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-10 flex flex-col items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-slate-800" />
          <p className="text-xs text-slate-700">
            {selectedAccount ? 'Standard accounts have no compliance rules.' : 'Select a Prop or 2-Phase challenge account to activate the rule engine.'}
          </p>
          {propAccounts.length === 0 && (
            <p className="text-[10px] text-slate-800">Create a Prop or 2-Phase account in the Dashboard first.</p>
          )}
        </div>
      </div>
    );
  }

  const c = computeCompliance(effectiveAccount, trades);

  const statusDanger = c.accountStatus === 'VIOLATED' || c.accountStatus === 'AT RISK';

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Compliance</p>
          <h1 className="text-xl font-bold text-white">Rule Engine</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ComplianceStatusBadge status={c.accountStatus} large />
          <button onClick={() => refetch()} className="p-1.5 border border-slate-800 rounded-sm text-slate-700 hover:text-slate-400 hover:border-slate-700 transition-all">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── Account + Template selector ── */}
      <div className="flex flex-wrap gap-2 items-center">
        {accounts.map(a => (
          <button key={a.id}
            onClick={() => { setSelectedAccountId(a.id); localStorage.setItem('selectedAccountId', a.id); }}
            className={`px-3 py-1.5 text-[10px] border rounded-sm transition-all font-mono ${
              selectedAccountId === a.id ? 'border-blue-500/60 bg-blue-500/10 text-blue-400' : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-300'
            }`}>{a.name}</button>
        ))}

      </div>

      {/* ── Critical Warning Banner ── */}
      {statusDanger && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-sm border ${
          c.accountStatus === 'VIOLATED' ? 'border-rose-500/50 bg-rose-950/20' : 'border-orange-500/40 bg-orange-950/15'
        }`}>
          <AlertTriangle className={`w-4 h-4 flex-shrink-0 ${c.accountStatus === 'VIOLATED' ? 'text-rose-500' : 'text-orange-400'}`} />
          <p className={`text-xs font-semibold ${c.accountStatus === 'VIOLATED' ? 'text-rose-400' : 'text-orange-400'}`}>
            {c.accountStatus === 'VIOLATED'
              ? `Account breached — balance $${c.currentBalance.toFixed(2)} has reached or exceeded the drawdown floor of $${c.minAllowedBalance.toFixed(2)}.`
              : `You've used ${c.ddUsagePct >= 90 ? c.ddUsagePct.toFixed(1) + '% of your max drawdown' : c.dailyUsagePct.toFixed(1) + '% of your daily drawdown'}. Consider reducing position size.`}
          </p>
        </div>
      )}

      {/* ── Top grid: Health + Balance + Probability ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Section title="Account Health" icon={Activity}>
          <div className="flex items-center gap-4">
            <HealthScore score={c.healthScore} />
            <div className="space-y-2 flex-1">
              <div>
                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Account</div>
                <div className="text-[10px] text-slate-400 font-mono">{effectiveAccount.name}</div>
              </div>
              <div>
                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Phase</div>
                <div className="text-[10px] text-slate-400 font-mono capitalize">{effectiveAccount.demo_type} · Phase {effectiveAccount.current_phase || '1'}</div>
              </div>
              <div>
                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Balance</div>
                <div className={`text-xs font-bold font-mono ${c.currentBalance >= c.startBalance ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ${c.currentBalance.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Balance Summary" icon={TrendingUp}>
          <div className="grid grid-cols-2 gap-3">
            <StatCell label="Starting" value={`$${c.startBalance.toLocaleString()}`} />
            <StatCell label="Current" value={`$${c.currentBalance.toFixed(2)}`}
              color={c.currentBalance >= c.startBalance ? 'text-emerald-400' : 'text-rose-400'} />
            <StatCell label="Peak Equity" value={`$${c.highestEquity.toFixed(2)}`} color="text-blue-400" />
            <StatCell label="Net P&L"
              value={`${c.totalPnL >= 0 ? '+' : ''}$${Math.abs(c.totalPnL).toFixed(2)}`}
              sub={`${(c.totalPnL / c.startBalance * 100).toFixed(2)}%`}
              color={c.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
          </div>
        </Section>

        <Section title="Challenge Probability" icon={Zap}>
          <ProbabilityMeter probability={c.passProbability} />
        </Section>
      </div>

      {/* ── Drawdown Section ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Section title={`Max Drawdown${effectiveAccount.trailing_drawdown ? ' (Trailing)' : ' (Static)'}`} icon={TrendingDown} danger={c.ddUsagePct >= 80}>
          <div className="space-y-4">
            <RuleBar
              label="Drawdown Used"
              usedValue={c.currentDD}
              limit={c.maxDDAllowed}
              usagePct={c.ddUsagePct}
              note={`Floor: $${c.minAllowedBalance.toFixed(2)} · Remaining: $${c.ddRemaining.toFixed(2)}`}
            />
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/40">
              <StatCell label="Used" value={`$${c.currentDD.toFixed(2)}`}
                color={c.ddUsagePct >= 80 ? 'text-rose-400' : 'text-amber-400'} />
              <StatCell label="Remaining" value={`$${c.ddRemaining.toFixed(2)}`} color="text-emerald-400" />
              <StatCell label="Limit" value={`$${c.maxDDAllowed.toFixed(2)}`} color="text-slate-400" />
            </div>
          </div>
        </Section>

        <Section title="Daily Drawdown" icon={Calendar} danger={c.dailyUsagePct >= 80}>
          <div className="space-y-4">
            <RuleBar
              label="Today's Loss"
              usedValue={c.todayLoss}
              limit={c.dailyDDAllowed}
              usagePct={c.dailyUsagePct}
              note={`Remaining today: $${c.dailyRemaining.toFixed(2)} · Resets at midnight`}
            />
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/40">
              <StatCell label="Used Today" value={`$${c.todayLoss.toFixed(2)}`}
                color={c.dailyUsagePct >= 80 ? 'text-rose-400' : 'text-amber-400'} />
              <StatCell label="Remaining" value={`$${c.dailyRemaining.toFixed(2)}`} color="text-emerald-400" />
              <StatCell label="Daily Limit" value={`$${c.dailyDDAllowed.toFixed(2)}`} color="text-slate-400" />
            </div>
            {c.dailyUsagePct >= 70 && (
              <div className="flex items-center gap-1.5 text-amber-400 text-[10px] border-t border-slate-800/40 pt-2">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                {c.dailyUsagePct >= 90
                  ? 'Critical: Stop trading today. One more loss could breach daily limit.'
                  : `You've used ${c.dailyUsagePct.toFixed(0)}% of your daily loss limit. Consider stopping.`}
              </div>
            )}
          </div>
        </Section>
      </div>

      {/* ── Profit Targets ── */}
      <Section title="Profit Targets" icon={Target}>
        <div className={`grid grid-cols-1 ${effectiveAccount.demo_type === '2phase' ? 'md:grid-cols-2' : ''} gap-6`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500">Phase 1 Target ({effectiveAccount.profit_target_phase1 || 10}%)</span>
              <span className={`text-[10px] font-mono font-semibold ${c.totalPnL >= c.p1Target ? 'text-emerald-400' : c.totalPnL < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                {c.totalPnL >= c.p1Target ? '✓ ACHIEVED' : c.totalPnL < 0 ? `-$${Math.abs(c.totalPnL).toFixed(2)} behind` : `$${c.p1Remaining.toFixed(2)} to go`}
              </span>
            </div>
            <RuleBar label="Progress" usedValue={Math.max(0, c.totalPnL)} limit={c.p1Target} usagePct={Math.max(0, c.p1Progress)} invert />
            <div className="grid grid-cols-3 gap-2">
              <StatCell label="Current P&L" value={`${c.totalPnL >= 0 ? '+' : '-'}$${Math.abs(c.totalPnL).toFixed(2)}`}
                color={c.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
              <StatCell label="Target" value={`$${c.p1Target.toFixed(2)}`} color="text-blue-400" />
              <StatCell label="Remaining" value={c.totalPnL >= c.p1Target ? '—' : `$${c.p1Remaining.toFixed(2)}`}
                color={c.totalPnL >= c.p1Target ? 'text-emerald-400' : 'text-slate-400'} />
            </div>
          </div>

          {effectiveAccount.demo_type === '2phase' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500">Phase 2 Target ({effectiveAccount.profit_target_phase2 || 5}%)</span>
                <span className={`text-[10px] font-mono font-semibold ${c.totalPnL >= c.p2Target ? 'text-emerald-400' : c.totalPnL < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                  {c.totalPnL >= c.p2Target ? '✓ ACHIEVED' : `$${c.p2Remaining.toFixed(2)} to go`}
                </span>
              </div>
              <RuleBar label="Progress" usedValue={Math.max(0, c.totalPnL)} limit={c.p2Target} usagePct={Math.max(0, c.p2Progress)} invert />
              <div className="grid grid-cols-3 gap-2">
                <StatCell label="Current P&L" value={`${c.totalPnL >= 0 ? '+' : '-'}$${Math.abs(c.totalPnL).toFixed(2)}`}
                  color={c.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
                <StatCell label="Target" value={`$${c.p2Target.toFixed(2)}`} color="text-blue-400" />
                <StatCell label="Remaining" value={c.totalPnL >= c.p2Target ? '—' : `$${c.p2Remaining.toFixed(2)}`}
                  color={c.totalPnL >= c.p2Target ? 'text-emerald-400' : 'text-slate-400'} />
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* ── Trading Days + Risk Capacity ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Section title="Minimum Trading Days" icon={Calendar}>
          <div className="space-y-3">
            <RuleBar
              label="Days Completed"
              usedValue={c.tradingDayCount}
              limit={c.minDays}
              usagePct={(c.tradingDayCount / c.minDays) * 100}
              prefix=""
              invert
              note={c.daysRemaining > 0 ? `${c.daysRemaining} more trading day${c.daysRemaining > 1 ? 's' : ''} required` : 'Minimum trading days met ✓'}
            />
            <div className="grid grid-cols-3 gap-2">
              <StatCell label="Completed" value={c.tradingDayCount} color="text-emerald-400" />
              <StatCell label="Required" value={c.minDays} color="text-blue-400" />
              <StatCell label="Remaining" value={c.daysRemaining > 0 ? c.daysRemaining : '✓'} color={c.daysRemaining === 0 ? 'text-emerald-400' : 'text-slate-400'} />
            </div>
          </div>
        </Section>

        <Section title="Remaining Risk Capacity" icon={ShieldCheck}>
          <div className="space-y-2">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/40">
              <span className="text-[10px] text-slate-600">Remaining Max Loss</span>
              <span className="text-[10px] font-mono font-semibold text-emerald-400">${c.ddRemaining.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/40">
              <span className="text-[10px] text-slate-600">Remaining Daily Loss</span>
              <span className="text-[10px] font-mono font-semibold text-emerald-400">${c.dailyRemaining.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[10px] text-slate-600">Suggested Max Position Risk</span>
              <span className="text-[10px] font-mono font-semibold text-blue-400">${Math.max(0, c.suggestedRisk).toFixed(2)}</span>
            </div>
            <p className="text-[9px] text-slate-800 pt-1">
              Position risk estimate = min(daily remaining × 10%, max remaining × 5%)
            </p>
          </div>
        </Section>
      </div>

      {/* ── Violation Log ── */}
      <Section title="Compliance History" icon={AlertTriangle} danger={c.violations.some(v => v.status === 'VIOLATED')}>
        <button
          onClick={() => setShowViolations(v => !v)}
          className="flex items-center gap-1.5 text-[9px] text-slate-600 hover:text-slate-400 transition-colors mb-2"
        >
          <ChevronDown className={`w-3 h-3 transition-transform ${showViolations ? 'rotate-180' : ''}`} />
          {showViolations ? 'Hide' : 'Show'} {c.violations.length} event{c.violations.length !== 1 ? 's' : ''}
        </button>
        {showViolations && <ViolationLog violations={c.violations} />}
        {!showViolations && c.violations.length === 0 && (
          <p className="text-[10px] text-slate-800">No warnings or violations logged.</p>
        )}
        {!showViolations && c.violations.length > 0 && (
          <div className="flex items-center gap-2">
            {c.violations.filter(v => v.status === 'VIOLATED').length > 0 && (
              <span className="text-[9px] text-rose-400">{c.violations.filter(v => v.status === 'VIOLATED').length} violation{c.violations.filter(v => v.status === 'VIOLATED').length > 1 ? 's' : ''}</span>
            )}
            {c.violations.filter(v => v.status === 'WARNING').length > 0 && (
              <span className="text-[9px] text-amber-400">{c.violations.filter(v => v.status === 'WARNING').length} warning{c.violations.filter(v => v.status === 'WARNING').length > 1 ? 's' : ''}</span>
            )}
          </div>
        )}
      </Section>
    </div>
  );
}