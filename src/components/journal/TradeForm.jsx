import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Mic, MicOff, NotebookPen } from 'lucide-react';
import { Dialog, Button, Field, Input, Select, Textarea, Switch, Segmented } from '../ui';
import ScreenshotUpload from './ScreenshotUpload';
import { AccountForm } from './AccountManager';
import TradeVoiceReview from './TradeVoiceReview';
import { GLOBAL_SYMBOLS, GLOBAL_MAP } from '../nse/nseData';
import { priceStore } from '../market/priceEngine';
import { useLivePrice } from '../market/useLivePrice';
import { base44 } from '../../api/base44Client';
import {
  TRADE_EMOTIONS, TRADE_SESSIONS, TRADE_SETUPS, TRADE_STATUSES, TRADE_TIMEFRAMES, TRADE_TYPES,
} from '../../lib/tradeOptions';
import { calculateRiskReward, createSpeechCapture, parseSpokenNumber, sessionForNow, toVoiceDateInput, validateTradeFields } from '../../lib/tradeVoice';
import { cn, fmtNum, toLocalInput } from '../../lib/utils';

const quoteOf = (symbol) => priceStore.getQuote(symbol)?.price ?? '';
const GLOBAL_TARGET = '__trade__';
const NUMBER_FIELDS = new Set(['entry_price', 'stop_loss', 'take_profit', 'quantity', 'exit_price', 'pnl']);

const blank = (recentTrade = null, accounts = []) => ({
  account_id: accounts.find((account) => account.id === recentTrade?.account_id)?.id ?? accounts[0]?.id ?? '',
  symbol: 'EURUSD', asset_type: 'forex', direction: 'Long', status: 'open', trade_type: 'Day Trade',
  entry_price: '', exit_price: '', quantity: 1, stop_loss: '', take_profit: '', pnl: '', setup_type: recentTrade?.setup_type || 'Demand Zone Bounce',
  timeframe: recentTrade?.timeframe || 'H1', session: sessionForNow(), reason_for_entry: '', entry_date: toLocalInput(new Date()), exit_date: '',
  notes: '', mistakes: '', emotions: 'calm', tags: [], chart_image_url: '', trade_quality: 'B', checklist_completed: false,
  risk_pct: 0.5, leverage: 100, account_currency: 'USD', tv_profit_ticks: '', tv_stop_ticks: '',
});

/** initial: a trade to edit. preset: starting values for a new trade, e.g. { symbol: 'XAUUSD' }. */
export default function TradeForm({ open, onClose, onSubmit, initial, preset, recentTrade, accounts = [], saving }) {
  const [f, setF] = useState(blank());
  const [addingAccount, setAddingAccount] = useState(false);
  const [formError, setFormError] = useState('');
  const [showValidation, setShowValidation] = useState(false);
  const [voiceTarget, setVoiceTarget] = useState(null);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [parsingVoice, setParsingVoice] = useState(false);
  const [voiceReview, setVoiceReview] = useState(null);
  const captureRef = useRef(null);
  // The entry price the form last filled in by itself. While Entry still shows it, a new symbol
  // brings its own live price; once you type your own price, it is left alone.
  const [autoEntry, setAutoEntry] = useState(null);
  const live = useLivePrice(f.symbol);
  const reviewLive = useLivePrice(voiceReview?.fields?.symbol || f.symbol);
  const validation = useMemo(() => validateTradeFields(f, live?.price), [f, live?.price]);
  useEffect(() => {
    if (!open) {
      captureRef.current?.stopListening();
      captureRef.current = null;
      setVoiceTarget(null);
      return;
    }
    setFormError('');
    setShowValidation(false);
    setVoiceTarget(null);
    setVoiceTranscript('');
    setVoiceError('');
    setParsingVoice(false);
    setVoiceReview(null);
    setAddingAccount(!initial && accounts.length === 0);
    if (initial) {
      setAutoEntry(null);
      setF({ ...blank(), ...initial, entry_date: toLocalInput(initial.entry_date), exit_date: toLocalInput(initial.exit_date) });
    } else {
      const b = blank(recentTrade, accounts);
      if (preset?.symbol && GLOBAL_MAP[preset.symbol]) { b.symbol = preset.symbol; b.asset_type = GLOBAL_MAP[preset.symbol].asset ?? b.asset_type; }
      b.entry_price = quoteOf(b.symbol);
      setAutoEntry(b.entry_price);
      setF(b);
    }
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => captureRef.current?.stopListening(), []);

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

  const rr = useMemo(() => calculateRiskReward(f), [f]);

  const finishVoice = (capture) => {
    if (captureRef.current === capture) {
      captureRef.current = null;
      setVoiceTarget(null);
    }
  };

  const listen = async (target) => {
    if (voiceTarget === target) {
      captureRef.current?.stopListening();
      return;
    }
    captureRef.current?.stopListening();
    setVoiceError('');
    setVoiceTranscript('');
    const capture = createSpeechCapture();
    captureRef.current = capture;
    setVoiceTarget(target);
    try {
      const transcript = await capture.startListening(setVoiceTranscript);
      finishVoice(capture);
      if (!transcript.trim()) {
        setVoiceError('No speech was detected. Try again or enter the trade manually.');
        return;
      }
      if (target !== GLOBAL_TARGET) {
        if (NUMBER_FIELDS.has(target)) {
          const number = parseSpokenNumber(transcript);
          if (number == null) {
            setVoiceError(`Could not understand a number for ${target.replaceAll('_', ' ')}. Try again or type it.`);
            return;
          }
          setF((current) => ({ ...current, [target]: String(number) }));
        } else {
          setF((current) => ({ ...current, [target]: transcript.trim() }));
        }
        return;
      }

      setParsingVoice(true);
      const today = new Date().toLocaleDateString('sv-SE');
      const parsed = await base44.integrations.Core.ParseTrade({
        transcript,
        symbols: GLOBAL_SYMBOLS.filter((symbol) => symbol.ticker !== 'VIX').map((symbol) => symbol.ticker),
        accounts: accounts.map((account) => account.name),
        today,
      });
      setVoiceReview(parsed);
    } catch (error) {
      finishVoice(capture);
      setVoiceError(error.message || 'Voice capture or parsing failed. You can enter the trade manually.');
    } finally {
      setParsingVoice(false);
    }
  };

  const editReviewField = (name, value) => {
    setVoiceReview((current) => ({
      ...current,
      fields: { ...current.fields, [name]: value },
      confidence: { ...current.confidence, [name]: 'high' },
    }));
  };

  const confirmReview = () => {
    const { fields } = voiceReview;
    const changes = {};
    for (const [name, value] of Object.entries(fields)) {
      if (value == null || value === '') continue;
      if (name === 'account_name') {
        const matches = accounts.filter((account) => account.name.toLowerCase() === value.toLowerCase());
        if (matches.length === 1) changes.account_id = matches[0].id;
      } else if (name === 'entry_date' || name === 'exit_date') {
        changes[name] = toVoiceDateInput(value);
      } else if (name === 'tags') {
        changes.tags = Array.isArray(value) ? value : value.split(',').map((tag) => tag.trim()).filter(Boolean);
      } else if (NUMBER_FIELDS.has(name)) {
        changes[name] = String(value);
      } else {
        changes[name] = value;
      }
    }
    if (changes.symbol) changes.asset_type = GLOBAL_MAP[changes.symbol]?.asset ?? f.asset_type;
    setF((current) => ({ ...current, ...changes }));
    setVoiceReview(null);
    setVoiceError('');
  };

  const submit = (e) => {
    e.preventDefault();
    setShowValidation(true);
    if (!f.account_id || !accounts.some((a) => a.id === f.account_id)) {
      setAddingAccount(accounts.length === 0);
      setFormError(accounts.length ? 'Choose which account this trade belongs to.' : 'Add a trading account first, then log the trade.');
      return;
    }
    if (Object.keys(validation.errors).length) {
      setFormError('Review the highlighted fields before logging this trade.');
      return;
    }
    setFormError('');
    const data = {
      ...f,
      entry_price: n(f.entry_price), exit_price: n(f.exit_price), quantity: n(f.quantity), stop_loss: n(f.stop_loss), take_profit: n(f.take_profit),
      pnl: f.status === 'closed' ? n(f.pnl) : null, rr_ratio: rr == null ? null : Number(rr.toFixed(2)),
      risk_pct: n(f.risk_pct), leverage: n(f.leverage), account_currency: f.account_currency || 'USD',
      tv_profit_ticks: n(f.tv_profit_ticks), tv_stop_ticks: n(f.tv_stop_ticks),
      entry_date: f.entry_date ? new Date(f.entry_date).toISOString() : null, exit_date: f.exit_date ? new Date(f.exit_date).toISOString() : null,
      tags: typeof f.tags === 'string' ? f.tags.split(',').map((x) => x.trim()).filter(Boolean) : f.tags,
    };
    onSubmit(data);
  };

  const invalidClass = (name) => showValidation && validation.errors[name] ? 'border-rose-500/60 focus:border-rose-400' : '';
  const fieldMessage = (name) => showValidation && (validation.errors[name] || validation.warnings[name])
    ? <span className={validation.errors[name] ? 'text-rose-300' : 'text-amber-300'}>{validation.errors[name] || validation.warnings[name]}</span>
    : null;
  const mic = (name) => (
    <button type="button" onClick={() => listen(name)} aria-label={`${voiceTarget === name ? 'Stop' : 'Dictate'} ${name.replaceAll('_', ' ')}`}
      title={voiceTarget === name ? 'Stop dictation' : 'Dictate into this field'}
      disabled={parsingVoice}
      className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition', voiceTarget === name ? 'border-rose-500/40 bg-rose-500/10 text-rose-300' : 'border-slate-700 bg-surface text-slate-400 hover:text-slate-100')}>
      {voiceTarget === name ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={NotebookPen} title={initial ? 'Edit trade' : 'Log a trade'} subtitle="Global markets journal · forex, indices, crypto, commodities"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button data-tour="trade-form-save" variant="primary" onClick={submit}
        disabled={!!voiceReview || !!voiceTarget || parsingVoice} loading={saving}>{initial ? 'Save changes' : 'Log trade'}</Button></>}>
      {addingAccount && (
        <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="mb-3 text-sm font-semibold text-slate-100">{accounts.length ? 'New trading account' : 'Add your first trading account'}</p>
          <AccountForm onSaved={(acc) => { setAddingAccount(false); setFormError(''); if (acc?.id) setF((x) => ({ ...x, account_id: acc.id })); }}
            onCancel={accounts.length ? () => setAddingAccount(false) : undefined} />
        </div>
      )}
      {formError && <p role="alert" className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{formError}</p>}
      <div className="mb-5 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" icon={voiceTarget === GLOBAL_TARGET ? MicOff : Mic}
            loading={parsingVoice} disabled={parsingVoice} onClick={() => listen(GLOBAL_TARGET)}>
            {parsingVoice ? 'Parsing trade…' : voiceTarget === GLOBAL_TARGET ? 'Stop dictating' : 'Dictate trade'}
          </Button>
          <span className="text-xs text-slate-500">Speak a trade, review every value, then fill the form.</span>
        </div>
        {(voiceTarget || parsingVoice || voiceTranscript) && (
          <p className="mt-2 rounded-lg bg-slate-900/80 px-3 py-2 text-sm text-slate-300" aria-live="polite">
            {parsingVoice ? 'Parsing transcript… ' : voiceTarget ? 'Listening… ' : 'Transcript: '}
            {voiceTranscript || (parsingVoice ? 'Waiting for the parser…' : '')}
          </p>
        )}
        {voiceError && <p role="alert" className="mt-2 text-xs text-rose-300">{voiceError}</p>}
      </div>
      {voiceReview && <TradeVoiceReview fields={voiceReview.fields} confidence={voiceReview.confidence} accounts={accounts}
        livePrice={reviewLive?.price} onChange={editReviewField} onConfirm={confirmReview}
        onRerecord={() => { setVoiceReview(null); listen(GLOBAL_TARGET); }}
        onCancel={() => { setVoiceReview(null); setVoiceTranscript(''); setVoiceError(''); }} />}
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
          <Field label="Status"><Select value={f.status} onChange={set('status')} options={TRADE_STATUSES} /></Field>
        </div>

        <div data-tour="trade-form-levels" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="Entry" hint={live?.price != null && (
            <button type="button" onClick={fillLivePrice} className="num hover:text-emerald-300" title="Fill in the current price">
              Live {fmtNum(live.price, GLOBAL_MAP[f.symbol]?.dp ?? 2)} · use
            </button>
          )}>
            <div className="flex gap-2"><Input type="number" step="any" value={f.entry_price} onChange={set('entry_price')} className={invalidClass('entry_price')} required />{mic('entry_price')}</div>
            {fieldMessage('entry_price')}
          </Field>
          <Field label="Stop loss" hint={fieldMessage('stop_loss')}><div className="flex gap-2"><Input type="number" step="any" value={f.stop_loss} onChange={set('stop_loss')} className={invalidClass('stop_loss')} />{mic('stop_loss')}</div></Field>
          <Field label="Take profit" hint={fieldMessage('take_profit')}><div className="flex gap-2"><Input type="number" step="any" value={f.take_profit} onChange={set('take_profit')} className={invalidClass('take_profit')} />{mic('take_profit')}</div></Field>
          <Field label="Size (lots)" hint={fieldMessage('quantity')}><div className="flex gap-2"><Input type="number" min="0" step="any" value={f.quantity} onChange={set('quantity')} className={invalidClass('quantity')} />{mic('quantity')}</div></Field>
          <Field label="Planned R:R">
            <div className={cn('input num flex items-center font-semibold', rr == null ? 'text-slate-600' : rr >= 2 ? 'text-emerald-400' : rr >= 1 ? 'text-amber-400' : 'text-rose-400')}>{rr == null ? '—' : `${rr.toFixed(2)}R`}</div>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="Risk %"><Input type="number" min="0" step="0.001" value={f.risk_pct} onChange={set('risk_pct')} /></Field>
          <Field label="Leverage"><Input type="number" min="0" step="0.01" value={f.leverage} onChange={set('leverage')} /></Field>
          <Field label="Account currency"><Input value={f.account_currency} onChange={set('account_currency')} maxLength={3} /></Field>
          <Field label="Profit ticks"><Input type="number" step="any" value={f.tv_profit_ticks} onChange={set('tv_profit_ticks')} /></Field>
          <Field label="Stop ticks"><Input type="number" step="any" value={f.tv_stop_ticks} onChange={set('tv_stop_ticks')} /></Field>
        </div>

        {f.status === 'closed' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Exit price"><div className="flex gap-2"><Input type="number" step="any" value={f.exit_price ?? ''} onChange={set('exit_price')} className={invalidClass('exit_price')} />{mic('exit_price')}</div></Field>
            <Field label="Realised P&L ($)" hint="Enter the broker-reported P&L; contract values vary by instrument.">
              <div className="flex gap-2"><Input type="number" step="any" value={f.pnl ?? ''} onChange={set('pnl')} className={invalidClass('pnl')} />{mic('pnl')}</div>
            </Field>
            <Field label="Exit time"><Input type="datetime-local" value={f.exit_date} onChange={set('exit_date')} /></Field>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Setup"><Select value={f.setup_type} onChange={set('setup_type')} options={TRADE_SETUPS} /></Field>
          <Field label="Session"><Select value={f.session} onChange={set('session')} options={TRADE_SESSIONS} /></Field>
          <Field label="Timeframe"><Select value={f.timeframe} onChange={set('timeframe')} options={TRADE_TIMEFRAMES} /></Field>
          <Field label="Type"><Select value={f.trade_type} onChange={set('trade_type')} options={TRADE_TYPES} /></Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Entry time"><Input type="datetime-local" value={f.entry_date} onChange={set('entry_date')} /></Field>
          <Field label="Emotion at entry">
            <Select data-tour="trade-form-emotion" value={f.emotions} onChange={set('emotions')} options={TRADE_EMOTIONS} />
          </Field>
        </div>

        <Field label="Reason for entry" hint="What did you see? Why here, why now?"><div className="flex items-start gap-2"><Textarea data-tour="trade-form-reason" value={f.reason_for_entry} onChange={set('reason_for_entry')} placeholder="HTF demand on H4, LTF break of structure, entry on retest…" />{mic('reason_for_entry')}</div></Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mistakes"><div className="flex gap-2"><Input value={f.mistakes} onChange={set('mistakes')} placeholder="Moved stop, early entry…" />{mic('mistakes')}</div></Field>
          <Field label="Tags (comma separated)"><div className="flex gap-2"><Input value={Array.isArray(f.tags) ? f.tags.join(', ') : f.tags} onChange={set('tags')} placeholder="london, sweep" />{mic('tags')}</div></Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Trade quality">
            <Segmented options={['A+', 'A', 'B', 'C', 'D']} value={f.trade_quality} onChange={(v) => setF((x) => ({ ...x, trade_quality: v }))} />
          </Field>
          <Switch checked={f.checklist_completed} onChange={(v) => setF((x) => ({ ...x, checklist_completed: v }))} label="Pre-trade checklist completed" />
        </div>

        <Field label="Chart screenshot"><ScreenshotUpload value={f.chart_image_url} onChange={(v) => setF((x) => ({ ...x, chart_image_url: v }))} /></Field>
        <Field label="Notes"><div className="flex items-start gap-2"><Textarea value={f.notes} onChange={set('notes')} />{mic('notes')}</div></Field>
      </form>
    </Dialog>
  );
}
