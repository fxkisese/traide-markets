import { Link } from 'react-router-dom';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { Wallet, TrendingUp, Eye, Flame, Zap, ShieldCheck, Clock, Globe2, Briefcase, Brain, Bell, Bot } from 'lucide-react';
import { useEntityList, useAI } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { useLivePrices, useIndices } from '../market/useLivePrice';
import { tradeStats } from '../../api/aiEngine';
import { computeCompliance } from '../compliance/complianceEngine';
import { NSE_STOCKS, GLOBAL_SYMBOLS, marketStatus, EAT_TIME } from '../nse/nseData';
import { ScoreRing, Sparkline, Badge, Delta, Progress } from '../ui';
import { cn, fmtKES, fmtPct, fmtNum, sum, avg, usd } from '../../lib/utils';

function PnL() {
  const { data: t = [] } = useEntityList('Trade');
  const st = tradeStats(t);
  return (
    <div className="grid grid-cols-2 gap-3">
      {[['Net', `${usd(st.net, { sign: true, dp: 0 })}`, st.net >= 0 ? 'text-emerald-400' : 'text-rose-400'], ['Win rate', `${st.winRate.toFixed(0)}%`, 'text-slate-50'], ['PF', Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞', 'text-slate-50'], ['Expectancy', `${usd(st.expectancy, { dp: 0 })}`, 'text-slate-50']].map(([l, v, c]) => (
        <div key={l}><p className="label">{l}</p><p className={cn('num mt-1 text-lg font-semibold', c)}>{v}</p></div>
      ))}
    </div>
  );
}
function Equity() {
  const { data: t = [] } = useEntityList('Trade');
  let c = 0;
  const d = t.filter((x) => x.status === 'closed').sort((a, b) => a.exit_date.localeCompare(b.exit_date)).map((x, i) => ({ i, v: (c += x.pnl) }));
  return (
    <div className="h-36">
      <ResponsiveContainer>
        <AreaChart data={d}><defs><linearGradient id="peq" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.35} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient></defs><Area dataKey="v" stroke="#10b981" strokeWidth={2} fill="url(#peq)" isAnimationActive={false} /></AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
function Watchlist() {
  const { data: w = [] } = useEntityList('NSEWatchlist');
  const q = useLivePrices();
  return <div className="space-y-2">{w.map((x) => <div key={x.id} className="flex items-center gap-2 text-xs"><span className="w-12 font-semibold text-slate-200">{x.ticker}</span><Sparkline data={q[x.ticker].spark} width={60} height={16} fill={false} /><span className="num ml-auto text-slate-100">{q[x.ticker].price.toFixed(2)}</span><Delta value={q[x.ticker].changePct} icon={false} className="w-14 justify-end text-2xs" /></div>)}</div>;
}
function Movers() {
  const q = useLivePrices();
  const m = NSE_STOCKS.map((s) => q[s.ticker]).sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 6);
  return <div className="grid grid-cols-2 gap-1.5">{m.map((x) => <div key={x.ticker} className={cn('rounded-lg px-2.5 py-2', x.changePct >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10')}><p className="text-xs font-semibold text-slate-50">{x.ticker}</p><p className={cn('num text-2xs', x.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(x.changePct)}</p></div>)}</div>;
}
function Signals() {
  const { data } = useAI('signals', {}, { key: ['os'] });
  return <div className="space-y-1.5">{data?.signals.filter((s) => s.direction !== 'hold').slice(0, 4).map((s) => <div key={s.ticker} className="flex items-center gap-2 text-xs"><span className="w-12 font-semibold text-slate-200">{s.ticker}</span><Badge tone={s.direction === 'buy' ? 'emerald' : 'rose'}>{s.direction}</Badge><Progress value={s.confidence} tone={s.direction === 'buy' ? 'emerald' : 'rose'} className="flex-1" /><span className="num text-slate-400">{s.confidence}%</span></div>)}</div>;
}
function Compliance() {
  const { user } = useAuth();
  const { data: t = [] } = useEntityList('Trade');
  const { data: n = [] } = useEntityList('NSETrade');
  const c = computeCompliance({ trades: t, nseTrades: n, user });
  return <div className="flex items-center gap-4"><ScoreRing value={c.score} size={96} stroke={7} label="Health" /><div className="space-y-1 text-2xs">{c.rules.filter((r) => r.status !== 'pass').slice(0, 4).map((r) => <p key={r.id} className="text-slate-400"><span className={r.status === 'fail' ? 'text-rose-400' : 'text-amber-400'}>●</span> {r.label}</p>)}</div></div>;
}
function Session() {
  const ms = marketStatus();
  const idx = useIndices();
  return <div><p className="num text-3xl font-bold text-slate-50">{EAT_TIME()}</p><p className="text-2xs text-slate-500">East Africa Time</p><div className="mt-3 flex items-center gap-2"><Badge tone={ms.state === 'open' ? 'emerald' : 'slate'} dot={ms.state === 'open' ? 'pulse' : true}>{ms.label}</Badge><span className="text-2xs text-slate-500">{ms.countdown}</span></div><p className="num mt-3 text-xs text-slate-400">NASI {idx.NASI?.price.toFixed(2)} <span className={idx.NASI?.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{fmtPct(idx.NASI?.changePct)}</span></p></div>;
}
function Global() {
  const q = useLivePrices();
  return <div className="space-y-1.5">{GLOBAL_SYMBOLS.slice(0, 7).map((g) => <div key={g.ticker} className="flex justify-between text-xs"><span className="text-slate-400">{g.ticker}</span><span className="num text-slate-100">{fmtNum(q[g.ticker].price, g.dp)} <span className={cn('ml-1 text-2xs', q[g.ticker].changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q[g.ticker].changePct)}</span></span></div>)}</div>;
}
function Positions() {
  const { data: n = [] } = useEntityList('NSETrade');
  const q = useLivePrices();
  const open = n.filter((t) => t.status === 'open');
  return <div className="space-y-1.5">{open.slice(0, 6).map((t) => { const p = (q[t.ticker].price - t.price_kes) * t.quantity; return <div key={t.id} className="flex justify-between text-xs"><span className="text-slate-300">{t.ticker} <span className="text-slate-600">×{t.quantity}</span></span><span className={cn('num', p >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtKES(p, { sign: true, dp: 0 })}</span></div>; })}<p className="num border-t border-slate-800 pt-1.5 text-right text-xs font-semibold text-slate-200">KES {fmtKES(sum(open, (t) => (q[t.ticker].price - t.price_kes) * t.quantity), { sign: true, dp: 0 })}</p></div>;
}
function Mood() {
  const { data: l = [] } = useEntityList('EmotionLog', { sort: '-date', limit: 7 });
  const v = avg(l, (x) => x.intensity);
  return <div><p className="label">7-entry avg intensity</p><p className={cn('num mt-1 text-3xl font-bold', v > 6 ? 'text-rose-400' : v > 4 ? 'text-amber-400' : 'text-emerald-400')}>{v.toFixed(1)}</p><div className="mt-2 flex gap-1">{l.map((x) => <span key={x.id} className="h-8 flex-1 rounded" style={{ background: `rgba(168,85,247,${x.intensity / 12})` }} title={x.pre_trade_emotion} />)}</div><Link to="/Psychology" className="mt-2 block text-2xs text-purple-400">Open psychology →</Link></div>;
}
function Alerts() {
  const { data: a = [] } = useEntityList('Alert');
  return <div className="space-y-1.5">{a.map((x) => <div key={x.id} className="flex justify-between text-xs"><span className="text-slate-300">{x.symbol} {x.condition} {x.threshold ?? ''}</span><Badge tone={x.is_active ? 'emerald' : 'slate'}>{x.is_active ? 'armed' : 'off'}</Badge></div>)}</div>;
}
function CoachTip() {
  const tips = ['Plan the trade, trade the plan.', 'Your stop is the price of being wrong. Pay it gracefully.', 'Two losses? Walk away. The market reopens tomorrow.', 'Size is the only variable you fully control.', 'Journal the why, not just the what.'];
  return <div><p className="text-sm italic leading-relaxed text-slate-200">“{tips[new Date().getDate() % tips.length]}”</p><Link to="/Coach" className="mt-3 inline-block text-2xs text-purple-400">Talk to coach →</Link></div>;
}

export const PANELS = {
  pnl: { title: 'P&L summary', icon: Wallet, tone: 'text-emerald-400', C: PnL },
  equity: { title: 'Equity curve', icon: TrendingUp, tone: 'text-emerald-400', C: Equity },
  watchlist: { title: 'Watchlist', icon: Eye, tone: 'text-blue-400', C: Watchlist },
  movers: { title: 'NSE movers', icon: Flame, tone: 'text-amber-400', C: Movers },
  signals: { title: 'AI signals', icon: Zap, tone: 'text-blue-400', C: Signals },
  compliance: { title: 'Compliance', icon: ShieldCheck, tone: 'text-emerald-400', C: Compliance },
  session: { title: 'Session clock', icon: Clock, tone: 'text-cyan-400', C: Session },
  global: { title: 'Global markets', icon: Globe2, tone: 'text-cyan-400', C: Global },
  positions: { title: 'Open NSE positions', icon: Briefcase, tone: 'text-amber-400', C: Positions },
  mood: { title: 'Mood tracker', icon: Brain, tone: 'text-purple-400', C: Mood },
  alerts: { title: 'Alerts', icon: Bell, tone: 'text-amber-400', C: Alerts },
  coach: { title: 'Coach tip', icon: Bot, tone: 'text-purple-400', C: CoachTip },
};
