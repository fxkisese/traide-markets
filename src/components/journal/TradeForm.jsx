import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, NotebookPen } from 'lucide-react';
import { Dialog, Button, Field, Input, Select, Textarea, Switch, Segmented } from '../ui';
import ScreenshotUpload from './ScreenshotUpload';
import { AccountForm } from './AccountManager';
import { GLOBAL_SYMBOLS, GLOBAL_MAP } from '../nse/nseData';
import { priceStore } from '../market/priceEngine';
import { useLivePrice } from '../market/useLivePrice';
import { cn, fmtNum, toLocalInput } from '../../lib/utils';

const quoteOf = (symbol) => priceStore.getQuote(symbol)?.price ?? '';

const blank = () => ({
  account_id: '', symbol: 'EURUSD', asset_type: 'forex', direction: 'Long', status: 'open', trade_type: 'Day Trade',
  entry_price: '', exit_price: '', quantity: 1, stop_loss: '', take_profit: '', pnl: '', setup_type: 'Demand Zone Bounce',
  timeframe: 'H1', session: 'London', reason_for_entry: '', entry_date: toLocalInput(new Date()), exit_date: '',
  notes: '', mistakes: '', emotions: 'calm', tags: [], chart_image_url: '', trade_quality: 'B', checklist_completed: false,
});

/** initial: a trade to edit. preset: starting values for a new trade, e.g. { symbol: 'XAUUSD' }. */
export default function TradeForm({ open, onClose, onSubmit, initial, preset, accounts = [], saving }) {
  const [f, setF] = useState(blank());
  const [addingAccount, setAddingAccount] = useState(false);
  const [formError, setFormError] = useState('');
  // The entry price the form last filled in by itself. While Entry still shows it, a new symbol
  // brings its own live price; once you type your own price, it is left alone.
  const [autoEntry, setAutoEntry] = useState(null);
  const live = useLivePrice(f.symbol);
  useEffect(() => {
    if (!open) return;
    setFormError('');
    setAddingAccount(!initial && accounts.length === 0);
    if (initial) {
      setAutoEntry(null);
      setF({ ...blank(), ...initial, entry_date: toLocalInput(initial.entry_date), exit_date: toLocalInput(initial.exit_date) });
    } else {
      const b = blank();
      b.account_id = accounts[0]?.id ?? '';
      if (preset?.symbol && GLOBAL_MAP[preset.symbol]) { b.symbol = preset.symbol; b.asset_type = GLOBAL_MAP[preset.symbol].asset ?? b.asset_type; }
      b.entry_price = quoteOf(b.symbol);
      setAutoEntry(b.entry_price);
      setF(b);
    }
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeSymbol = (s) => {
    const price = quoteOf(s);
    const keepTyped = f.entry_price !== '' && f.entry_price != null && String(f.entry_price) !== String(autoEntry);
    if (!keepTyped) setAutoEntry(price);
    setF((x) => ({ ...x, symbol: s, asset_type: GLOBAL_MAP[s]?.asset ?? x.asset_type, entry_price: keepTyped ? x.entry_price : price }));
  };
  const fillLivePrice = () => {
    if (live?.price == null) return;
    setAutoEntry(live.price);
    setF((x) => ({ ...x, entry_price: live.price }));
  };

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'number' ? e.target.value : e.target.value) : e }));
  const n = (v) => (v === '' || v == null ? null : Number(v));

  const rr = useMemo(() => {
    const e = n(f.entry_price), s = n(f.stop_loss), t = n(f.take_profit);
    if (!e || !s || !t || e === s) return null;
    return Math.abs(t - e) / Math.abs(e - s);
  }, [f.entry_price, f.stop_loss, f.take_profit]);

  const submit = (e) => {
    e.preventDefault();
    if (!f.account_id || !accounts.some((a) => a.id === f.account_id)) {
      setAddingAccount(accounts.length === 0);
      setFormError(accounts.length ? 'Choose which account this trade belongs to.' : 'Add a trading account first, then log the trade.');
      return;
    }
    setFormError('');
    const data = {
      ...f,
      entry_price: n(f.entry_price), exit_price: n(f.exit_price), quantity: n(f.quantity), stop_loss: n(f.stop_loss), take_profit: n(f.take_profit),
      pnl: f.status === 'closed' ? n(f.pnl) : null, rr_ratio: rr ? Number(rr.toFixed(2)) : null,
      entry_date: f.entry_date ? new Date(f.entry_date).toISOString() : null, exit_date: f.exit_date ? new Date(f.exit_date).toISOString() : null,
      tags: typeof f.tags === 'string' ? f.tags.split(',').map((x) => x.trim()).filter(Boolean) : f.tags,
    };
    onSubmit(data);
  };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={NotebookPen} title={initial ? 'Edit trade' : 'Log a trade'} subtitle="Global markets journal · forex, indices, crypto, commodities"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button data-tour="trade-form-save" variant="primary" onClick={submit} loading={saving}>{initial ? 'Save changes' : 'Log trade'}</Button></>}>
      {addingAccount && (
        <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="mb-3 text-sm font-semibold text-slate-100">{accounts.length ? 'New trading account' : 'Add your first trading account'}</p>
          <AccountForm onSaved={(acc) => { setAddingAccount(false); setFormError(''); if (acc?.id) setF((x) => ({ ...x, account_id: acc.id })); }}
            onCancel={accounts.length ? () => setAddingAccount(false) : undefined} />
        </div>
      )}
      {formError && <p role="alert" className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{formError}</p>}
      <form onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Symbol" className="col-span-2 sm:col-span-1">
            <Select data-tour="trade-form-symbol" value={f.symbol} onChange={(e) => changeSymbol(e.target.value)}
              options={GLOBAL_SYMBOLS.filter((g) => g.ticker !== 'VIX').map((g) => ({ value: g.ticker, label: g.ticker }))} />
          </Field>
          <Field label="Direction" className="col-span-2 sm:col-span-1">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-1">
              {['Long', 'Short'].map((d) => (
                <button type="button" key={d} onClick={() => setF((x) => ({ ...x, direction: d }))}
                  className={cn('flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition', f.direction === d ? (d === 'Long' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300') : 'text-slate-500')}>
                  {d === 'Long' ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{d}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Account">
            <Select value={f.account_id} onChange={(e) => { if (e.target.value === '__new') setAddingAccount(true); else { setFormError(''); setF((x) => ({ ...x, account_id: e.target.value })); } }}
              options={[...(f.account_id ? [] : [{ value: '', label: accounts.length ? 'Choose account…' : 'No accounts yet' }]), ...accounts.map((a) => ({ value: a.id, label: a.name })), { value: '__new', label: '+ New account…' }]} />
          </Field>
          <Field label="Status"><Select value={f.status} onChange={set('status')} options={['open', 'closed']} /></Field>
        </div>

        <div data-tour="trade-form-levels" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="Entry" hint={live?.price != null && (
            <button type="button" onClick={fillLivePrice} className="num hover:text-emerald-300" title="Fill in the current price">
              Live {fmtNum(live.price, GLOBAL_MAP[f.symbol]?.dp ?? 2)} · use
            </button>
          )}>
            <Input type="number" step="any" value={f.entry_price} onChange={set('entry_price')} required />
          </Field>
          <Field label="Stop loss"><Input type="number" step="any" value={f.stop_loss} onChange={set('stop_loss')} /></Field>
          <Field label="Take profit"><Input type="number" step="any" value={f.take_profit} onChange={set('take_profit')} /></Field>
          <Field label="Size (lots)"><Input type="number" step="any" value={f.quantity} onChange={set('quantity')} /></Field>
          <Field label="Planned R:R">
            <div className={cn('input num flex items-center font-semibold', rr == null ? 'text-slate-600' : rr >= 2 ? 'text-emerald-400' : rr >= 1 ? 'text-amber-400' : 'text-rose-400')}>{rr ? `${rr.toFixed(2)}R` : '—'}</div>
          </Field>
        </div>

        {f.status === 'closed' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Exit price"><Input type="number" step="any" value={f.exit_price ?? ''} onChange={set('exit_price')} /></Field>
            <Field label="Realised P&L ($)"><Input type="number" step="any" value={f.pnl ?? ''} onChange={set('pnl')} /></Field>
            <Field label="Exit time"><Input type="datetime-local" value={f.exit_date} onChange={set('exit_date')} /></Field>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Setup"><Select value={f.setup_type} onChange={set('setup_type')} options={['Demand Zone Bounce', 'Supply Rejection', 'Breakout Retest', 'Liquidity Sweep', 'Trend Continuation', 'Range Fade', 'Other']} /></Field>
          <Field label="Session"><Select value={f.session} onChange={set('session')} options={['Asian', 'London', 'New York', 'London/NY Overlap', 'Pre-Market', 'After-Hours']} /></Field>
          <Field label="Timeframe"><Select value={f.timeframe} onChange={set('timeframe')} options={['M1', 'M5', 'M15', 'H1', 'H4', 'D1']} /></Field>
          <Field label="Type"><Select value={f.trade_type} onChange={set('trade_type')} options={['Scalp', 'Day Trade', 'Intraday', 'Position']} /></Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Entry time"><Input type="datetime-local" value={f.entry_date} onChange={set('entry_date')} /></Field>
          <Field label="Emotion at entry">
            <Select data-tour="trade-form-emotion" value={f.emotions} onChange={set('emotions')} options={['calm', 'confident', 'focused', 'anxious', 'fomo', 'revenge', 'bored', 'tired']} />
          </Field>
        </div>

        <Field label="Reason for entry" hint="What did you see? Why here, why now?"><Textarea data-tour="trade-form-reason" value={f.reason_for_entry} onChange={set('reason_for_entry')} placeholder="HTF demand on H4, LTF break of structure, entry on retest…" /></Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mistakes"><Input value={f.mistakes} onChange={set('mistakes')} placeholder="Moved stop, early entry…" /></Field>
          <Field label="Tags (comma separated)"><Input value={Array.isArray(f.tags) ? f.tags.join(', ') : f.tags} onChange={set('tags')} placeholder="london, sweep" /></Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Trade quality">
            <Segmented options={['A+', 'A', 'B', 'C', 'D']} value={f.trade_quality} onChange={(v) => setF((x) => ({ ...x, trade_quality: v }))} />
          </Field>
          <Switch checked={f.checklist_completed} onChange={(v) => setF((x) => ({ ...x, checklist_completed: v }))} label="Pre-trade checklist completed" />
        </div>

        <Field label="Chart screenshot"><ScreenshotUpload value={f.chart_image_url} onChange={(v) => setF((x) => ({ ...x, chart_image_url: v }))} /></Field>
        <Field label="Notes"><Textarea value={f.notes} onChange={set('notes')} /></Field>
      </form>
    </Dialog>
  );
}
