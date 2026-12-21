import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Bot, Target, Brain, Shield, TrendingUp, Coins, GraduationCap, Sparkles } from 'lucide-react';
import { Card, CardHeader, PageHeader, Badge, Segmented } from '../components/ui';
import ChatInterface from '../components/coach/ChatInterface';
import { useAuth } from '../lib/AuthContext';
import { useEntityList } from '../lib/hooks';
import { base44 } from '../api/base44Client';
import { useLivePrice } from '../components/market/useLivePrice';
import { normalizeTrades, summarize } from '../lib/journalStats';
import { cn, fmtKES, usd } from '../lib/utils';

const PROMPTS = [
  { icon: TrendingUp, cat: 'Markets', items: ["What's happening in the market today?", 'Any buy signals today?', 'How am I doing?'] },
  { icon: Shield, cat: 'Risk', items: ['Size a position for me', 'Where should I put my stop?'] },
  { icon: Brain, cat: 'Mindset', items: ['I keep FOMO buying', 'How do I stop revenge trading?'] },
  { icon: Coins, cat: 'Nairobi stocks', items: ['Analyse SCOM', 'What are the NSE trading costs?', 'Best dividend stocks right now'] },
  { icon: GraduationCap, cat: 'Basics', items: ['How do I start on the NSE?', "What's happening on the NSE?"] },
];

export default function Coach() {
  const { user } = useAuth();
  const { data: nse = [] } = useEntityList('NSETrade');
  const { data: trades = [] } = useEntityList('Trade');
  const fx = useLivePrice('USDKES');
  const usdKes = fx && !fx.unavailable && (fx.real || fx.status === 'simulated') ? fx.price : null;
  const st = summarize(normalizeTrades(trades, nse, { usdKes }));
  const mode = useMutation({ mutationFn: (m) => base44.auth.updateMe({ coach_mode: m }) });
  // /Coach?ask=…: a question from the Home briefing, sent once; the address is then cleaned so a reload doesn't ask again.
  const [params, setParams] = useSearchParams();
  const [question] = useState(() => (params.get('ask') || '').slice(0, 500));
  useEffect(() => { if (params.has('ask')) setParams({}, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = (q) => {
    const el = document.querySelector('textarea[placeholder^="Ask your coach"]');
    if (!el) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(el, q);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={Bot} eyebrow="Mind" title="Coach AI" subtitle="A trading mentor that reads your journal, your rules and live global markets" tone="purple"
        actions={<Badge tone="purple" dot="pulse">Context-aware</Badge>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card data-tour="coach-chat" className="flex h-[calc(100vh-220px)] min-h-[560px] flex-col overflow-hidden">
          <CardHeader label="Session" title="Mentor chat" icon={Sparkles} iconTone="text-purple-400" actions={<Badge tone="emerald" dot="pulse">online</Badge>} />
          <ChatInterface ask={question} channel="coach" className="relative flex-1" />
        </Card>

        <div className="space-y-4">
          <Card data-tour="coach-style">
            <CardHeader label="Coach style" title="How should I talk to you?" icon={Target} />
            <div className="space-y-2 p-4">
              <Segmented className="w-full [&>button]:flex-1" options={[{ value: 'supportive', label: 'Supportive' }, { value: 'balanced', label: 'Balanced' }, { value: 'tough', label: 'Tough love' }]} value={user?.coach_mode || 'balanced'} onChange={(m) => mode.mutate(m)} />
              <p className="text-2xs text-slate-500">{{ supportive: 'Encouraging, focused on progress.', balanced: 'Clear, direct, constructive.', tough: 'No sugar-coating. Brutally honest about leaks.' }[user?.coach_mode || 'balanced']}</p>
            </div>
          </Card>
          <Card data-tour="coach-context">
            <CardHeader label="What I know about you" title="Context" icon={Brain} iconTone="text-purple-400" />
            <div className="grid grid-cols-2 gap-2 p-4 text-xs">
              {[['Trades logged', trades.length + nse.length], ['Net P&L', usd(st.net, { sign: true, dp: 0, compact: Math.abs(st.net) >= 1e5 })], ['Win rate', st.winRate == null ? '—' : `${st.winRate.toFixed(0)}%`], ['Profit factor', st.profitFactor == null ? '—' : Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'], ['Max risk', user?.max_risk_per_trade != null ? `${user.max_risk_per_trade}%` : '—'], ['Capital', user?.account_balance_kes != null ? `KES ${fmtKES(user.account_balance_kes, { compact: true })}` : '—']].map(([l, v]) => (
                <div key={l} className="rounded-lg bg-slate-950/50 p-2"><p className="text-2xs text-slate-500">{l}</p><p className="num mt-0.5 font-semibold text-slate-100">{v}</p></div>
              ))}
            </div>
          </Card>
          <Card data-tour="coach-prompts">
            <CardHeader label="Smart prompts" title="Try asking" icon={Sparkles} />
            <div className="space-y-3 p-4">
              {PROMPTS.map((p) => (
                <div key={p.cat}>
                  <p className="label mb-1.5 flex items-center gap-1.5"><p.icon className="h-3 w-3" />{p.cat}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.items.map((q) => <button key={q} onClick={() => ask(q)} className={cn('rounded-full border border-slate-800 bg-slate-900/50 px-2.5 py-1 text-2xs text-slate-300 transition hover:border-purple-500/50 hover:text-slate-50')}>{q}</button>)}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
