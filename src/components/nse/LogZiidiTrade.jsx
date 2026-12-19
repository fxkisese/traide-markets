import { useEffect, useMemo, useState } from 'react';
import { Landmark, Sparkles, CheckCircle2, AlertTriangle, Lightbulb } from 'lucide-react';
import { Dialog, Button, Field, Input, Select, Textarea, ScoreRing, Badge } from '../ui';
import { NSE_STOCKS, STOCK_MAP, estimateFees, DEFAULT_FEE_RATE } from './nseData';
import { priceStore } from '../market/priceEngine';
import { base44 } from '../../api/base44Client';
import { useAuth } from '../../lib/AuthContext';
import { useEntityList } from '../../lib/hooks';
import { useToast } from '../ui/toast';
import { cn, fmtKES, todayISO } from '../../lib/utils';

const EMOS = [['confident', '😎'], ['calm', '🧘'], ['uncertain', '🤔'], ['fomo', '🔥'], ['fearful', '😰']];

export default function LogZiidiTrade({ open, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data: history = [] } = useEntityList('NSETrade');
  const [f, setF] = useState({});
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => {
    if (open) {
      setAnalysis(null);
      setF({ ticker: 'SCOM', action: 'buy', quantity: 100, price_kes: priceStore.getQuote('SCOM').price, trade_date: todayISO(), executed_via: 'ziidi_trader', reasoning: '', emotion_tag: 'calm' });
    }
  }, [open]);

  const feeRate = user?.fee_rate ?? DEFAULT_FEE_RATE;
  const value = (Number(f.quantity) || 0) * (Number(f.price_kes) || 0);
  const fee = estimateFees(value, feeRate);
  const pctOfAcct = (value / (user?.account_balance_kes || 250000)) * 100;
  const breakeven = f.action === 'buy' ? (Number(f.price_kes) * (1 + feeRate * 2)) : null;
  const s = STOCK_MAP[f.ticker];
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const warnings = useMemo(() => {
    const w = [];
    if (pctOfAcct > 25) w.push(`This is ${pctOfAcct.toFixed(0)}% of your capital, above the 25% concentration rule.`);
    if (value > 0 && value < 5000) w.push('Small ticket size: fees take an outsized share.');
    if (f.emotion_tag === 'fomo') w.push('You tagged FOMO. Consider the 10-minute rule before submitting.');
    if ((f.reasoning || '').length < 20) w.push('Add a thesis. Future-you will want to know why.');
    return w;
  }, [pctOfAcct, value, f.emotion_tag, f.reasoning]);

  const submit = async () => {
    setSaving(true);
    try {
      const trade = {
        ...f, company_name: s?.name, quantity: Number(f.quantity), price_kes: Number(f.price_kes),
        total_value_kes: Number(value.toFixed(2)), brokerage_fee_kes: fee, status: f.action === 'buy' ? 'open' : 'closed',
      };
      const res = await base44.integrations.Core.InvokeLLM({ task: 'journal_analysis', context: { trade, user, history } });
      const created = await base44.entities.NSETrade.create({ ...trade, coach_feedback: res.coach_feedback });
      setAnalysis({ ...res, trade: created });
      toast({ title: `${trade.action === 'buy' ? 'Bought' : 'Sold'} ${trade.quantity.toLocaleString()} ${trade.ticker}`, description: `Logged · AI grade ${res.grade}`, tone: 'emerald' });
    } catch (e) {
      toast({ title: 'Could not log trade', description: e.message, tone: 'rose' });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={Landmark} title={analysis ? 'AI trade analysis' : 'Log NSE trade'} subtitle={analysis ? `${analysis.trade.ticker} · ${analysis.verdict}` : 'Record an execution from Ziidi Trader or your broker'}
      footer={analysis ? <Button variant="primary" onClick={onClose}>Done</Button> : <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button data-tour="nse-form-submit" variant="success" loading={saving} onClick={submit} disabled={!value}>Log & analyse</Button></>}>
      {analysis ? (
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex flex-col items-center gap-2">
            <ScoreRing value={analysis.score} size={130} label="Trade score" sublabel={analysis.grade} />
            <Badge tone={analysis.score >= 75 ? 'emerald' : analysis.score >= 55 ? 'amber' : 'rose'}>{analysis.verdict}</Badge>
          </div>
          <div className="flex-1 space-y-2 text-[13px]">
            {analysis.strengths.map((x, i) => <p key={`s${i}`} className="flex gap-2 text-slate-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />{x}</p>)}
            {analysis.risks.map((x, i) => <p key={`r${i}`} className="flex gap-2 text-slate-300"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />{x}</p>)}
            <p className="flex gap-2 rounded-lg border border-purple-500/25 bg-purple-500/5 p-3 text-purple-100"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-purple-300" />{analysis.suggestion}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Stock" className="col-span-2">
              <Select data-tour="nse-form-stock" value={f.ticker} onChange={(e) => { const t = e.target.value; setF((x) => ({ ...x, ticker: t, price_kes: priceStore.getQuote(t).price })); }}
                options={NSE_STOCKS.map((st) => ({ value: st.ticker, label: `${st.ticker} · ${st.name}` }))} />
            </Field>
            <Field label="Action">
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-1">
                {['buy', 'sell'].map((a) => (
                  <button type="button" key={a} onClick={() => setF((x) => ({ ...x, action: a }))} className={cn('rounded-md py-1.5 text-xs font-semibold uppercase transition', f.action === a ? (a === 'buy' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300') : 'text-slate-500')}>{a}</button>
                ))}
              </div>
            </Field>
            <Field label="Date"><Input type="date" value={f.trade_date || ''} onChange={set('trade_date')} /></Field>
            <Field label="Quantity (shares)"><Input data-tour="nse-form-qty" type="number" min="1" value={f.quantity ?? ''} onChange={set('quantity')} /></Field>
            <Field label="Price (KES)" hint={`Live: ${priceStore.getQuote(f.ticker || 'SCOM')?.price.toFixed(2)}`}><Input type="number" step="0.05" value={f.price_kes ?? ''} onChange={set('price_kes')} /></Field>
            <Field label="Executed via" className="col-span-2"><Select value={f.executed_via} onChange={set('executed_via')} options={[{ value: 'ziidi_trader', label: 'Ziidi Trader' }, { value: 'broker_app', label: 'Broker app' }, { value: 'broker_desk', label: 'Broker dealing desk' }, { value: 'other', label: 'Other' }]} /></Field>
          </div>

          <div data-tour="nse-form-costs" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-800 bg-slate-800 sm:grid-cols-4">
            {[['Consideration', `KES ${fmtKES(value)}`], [`Est. fees (${(feeRate * 100).toFixed(2)}%)`, `KES ${fmtKES(fee)}`], ['Total cost', `KES ${fmtKES(value + (f.action === 'buy' ? fee : -fee))}`], ['Break-even', breakeven ? `KES ${breakeven.toFixed(2)}` : '—']].map(([l, v]) => (
              <div key={l} className="bg-slate-950/90 px-3 py-2.5"><p className="label !text-xxs">{l}</p><p className="num mt-0.5 text-[13px] font-semibold text-slate-50">{v}</p></div>
            ))}
          </div>

          <Field label="How are you feeling?">
            <div data-tour="nse-form-feeling" className="grid grid-cols-5 gap-1.5">
              {EMOS.map(([e, em]) => (
                <button type="button" key={e} onClick={() => setF((x) => ({ ...x, emotion_tag: e }))} className={cn('flex flex-col items-center gap-1 rounded-lg border py-2 text-2xs capitalize transition', f.emotion_tag === e ? 'border-blue-500/50 bg-blue-500/10 text-slate-50' : 'border-slate-800 text-slate-500 hover:border-slate-700')}>
                  <span className="text-base">{em}</span>{e}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Reasoning / thesis"><Textarea data-tour="nse-form-reasoning" value={f.reasoning || ''} onChange={set('reasoning')} placeholder="Why this stock, why now? What would make you wrong?" /></Field>

          {warnings.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300"><Sparkles className="h-3.5 w-3.5" />Pre-trade check</p>
              {warnings.map((w) => <p key={w} className="text-xs text-amber-100/80">• {w}</p>)}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
