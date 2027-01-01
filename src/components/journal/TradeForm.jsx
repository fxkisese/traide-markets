import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, NotebookPen } from 'lucide-react';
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
import './tradeForm.css';

const quoteOf = (symbol) => priceStore.getQuote(symbol)?.price ?? '';
const GLOBAL_TARGET = '__trade__';
const NUMBER_FIELDS = new Set(['entry_price', 'stop_loss', 'take_profit', 'quantity', 'exit_price', 'pnl']);
const finiteLivePrice = (value) => {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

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
      setF(b);
    }
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => captureRef.current?.stopListening(), []);

  const changeSymbol = (s) => {
    setF((x) => ({ ...x, symbol: s, asset_type: GLOBAL_MAP[s]?.asset ?? x.asset_type }));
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
  const liveMatchesSymbol = live?.ticker === f.symbol || live?.symbol === f.symbol;
  const livePrice = liveMatchesSymbol ? finiteLivePrice(live?.price) : null;
  const entryPrice = finiteLivePrice(f.entry_price);
  const liveGap = livePrice != null && entryPrice != null && livePrice > 0
    ? Math.abs(entryPrice - livePrice) / livePrice * 100
    : null;
  const requiredMissing = !f.account_id
    ? 'Account'
    : entryPrice == null
      ? 'Entry'
      : finiteLivePrice(f.stop_loss) == null
        ? 'Stop loss'
        : finiteLivePrice(f.quantity) == null || finiteLivePrice(f.quantity) <= 0
          ? 'Size'
          : Object.keys(validation.errors).length
            ? 'Highlighted field'
            : null;
  const rrClass = rr == null ? '' : rr >= 2 ? 'rr-good' : rr >= 1 ? 'rr-mid' : 'rr-low';
  const setupTitle = String(f.setup_type || '');
  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={NotebookPen} title={initial ? 'Edit trade' : 'Log a trade'} subtitle="Global markets journal"
      className="trade-dialog" headerClassName="trade-dialog-header" bodyClassName="trade-dialog-body" footerClassName="trade-dialog-footer"
      footer={<>
        <span className="trade-required">{requiredMissing ? `Missing: ${requiredMissing}` : 'Ready to log'}</span>
        <div className="trade-dialog-footer-actions">
          <Button className="trade-cancel" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button className="trade-submit" data-tour="trade-form-save" variant="primary" onClick={submit}
            disabled={!!requiredMissing || !!voiceReview || parsingVoice} loading={saving}>{initial ? 'Save changes' : 'Log trade'}</Button>
        </div>
      </>}>
      {addingAccount && (
        <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="mb-3 text-sm font-semibold text-slate-100">{accounts.length ? 'New trading account' : 'Add your first trading account'}</p>
          <AccountForm onSaved={(acc) => { setAddingAccount(false); setFormError(''); if (acc?.id) setF((x) => ({ ...x, account_id: acc.id })); }}
            onCancel={accounts.length ? () => setAddingAccount(false) : undefined} />
        </div>
      )}
      {formError && <p role="alert" className="trade-inline-error">{formError}</p>}
      {voiceReview && <TradeVoiceReview fields={voiceReview.fields} confidence={voiceReview.confidence} accounts={accounts}
        livePrice={reviewLive?.price} onChange={editReviewField} onConfirm={confirmReview}
        onRerecord={() => { setVoiceReview(null); listen(GLOBAL_TARGET); }}
        onCancel={() => { setVoiceReview(null); setVoiceTranscript(''); setVoiceError(''); }} />}
      <form onSubmit={submit} className="trade-form" noValidate
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type !== 'datetime-local') {
            event.preventDefault();
            submit(event);
          }
        }}>
        <section className="trade-section">
          <div className="trade-section-heading">Instrument</div>
          <div className="trade-grid">
            <Field label="Symbol" className="trade-field">
              <Select className="trade-select" title={f.symbol} data-tour="trade-form-symbol" value={f.symbol} onChange={(e) => changeSymbol(e.target.value)}
                options={GLOBAL_SYMBOLS.filter((g) => g.ticker !== 'VIX').map((g) => ({ value: g.ticker, label: g.ticker }))} />
            </Field>
            <Field label="Direction" className="trade-field">
              <div className="trade-direction" role="radiogroup" aria-label="Direction">
                {['Long', 'Short'].map((d) => (
                  <button type="button" role="radio" aria-checked={f.direction === d} data-direction={d.toLowerCase()} key={d}
                    onClick={() => setF((x) => ({ ...x, direction: d }))}>
                    {d}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Account" className="trade-field">
              <Select className="trade-select" title={accounts.find((a) => a.id === f.account_id)?.name || ''}
                value={f.account_id} onChange={(e) => { if (e.target.value === '__new') setAddingAccount(true); else { setFormError(''); setF((x) => ({ ...x, account_id: e.target.value })); } }}
                options={[...(f.account_id ? [] : [{ value: '', label: accounts.length ? 'Choose account…' : 'No accounts yet' }]), ...accounts.map((a) => ({ value: a.id, label: a.name })), { value: '__new', label: '+ New account…' }]} />
            </Field>
            <Field label="Status" className="trade-field"><Select className="trade-select" value={f.status} onChange={set('status')} options={TRADE_STATUSES} /></Field>
          </div>
        </section>

        <section className="trade-section">
          <div className="trade-section-heading">Prices</div>
          <div data-tour="trade-form-levels" className="trade-grid trade-grid-prices">
            <Field label="Entry" className="trade-field" hint={livePrice != null ? (
              <span className="trade-price-hint"><span>Live {fmtNum(livePrice, GLOBAL_MAP[f.symbol]?.dp ?? 2)}</span><button type="button" onClick={fillLivePrice}>use</button></span>
            ) : null}>
              <Input type="text" inputMode="decimal" value={f.entry_price} onChange={set('entry_price')} className={`${invalidClass('entry_price')} trade-numeric`} required />
              {fieldMessage('entry_price')}
            </Field>
            <Field label="Stop loss" className="trade-field" hint={fieldMessage('stop_loss')}>
              <Input type="text" inputMode="decimal" value={f.stop_loss} onChange={set('stop_loss')} className={`${invalidClass('stop_loss')} trade-numeric`} />
            </Field>
            <Field label="Target" className="trade-field" hint={fieldMessage('take_profit')}>
              <Input type="text" inputMode="decimal" value={f.take_profit} onChange={set('take_profit')} className={`${invalidClass('take_profit')} trade-numeric`} />
            </Field>
            <Field label="Planned R:R" className="trade-field">
              <div className={`trade-rr ${rrClass}`}>{rr == null ? '—' : `${rr.toFixed(2)}R`}</div>
            </Field>
            {liveGap != null && liveGap > 0.5 && (
              <p role="status" className="trade-price-warning">Entry is {liveGap.toFixed(2)}% away from live price. Check the price.</p>
            )}
          </div>
        </section>

        <section className="trade-section">
          <div className="trade-section-heading">Sizing</div>
          <div className="trade-grid trade-grid-sizing">
            <Field label="Size (lots)" className="trade-field" hint={fieldMessage('quantity')}><Input type="text" inputMode="decimal" value={f.quantity} onChange={set('quantity')} className={`${invalidClass('quantity')} trade-numeric`} /></Field>
            <Field label="Risk %" className="trade-field"><Input type="text" inputMode="decimal" value={f.risk_pct} onChange={set('risk_pct')} className="trade-numeric" /></Field>
            <Field label="Leverage" className="trade-field"><Input type="text" inputMode="decimal" value={f.leverage} onChange={set('leverage')} className="trade-numeric" /></Field>
            <Field label="Account currency" className="trade-field"><Input type="text" value={f.account_currency} onChange={set('account_currency')} maxLength={3} /></Field>
            <Field label="Profit ticks" className="trade-field"><Input type="text" inputMode="decimal" value={f.tv_profit_ticks} onChange={set('tv_profit_ticks')} className="trade-numeric" /></Field>
            <Field label="Stop ticks" className="trade-field"><Input type="text" inputMode="decimal" value={f.tv_stop_ticks} onChange={set('tv_stop_ticks')} className="trade-numeric" /></Field>
          </div>
        </section>

        <section className="trade-section">
          <div className="trade-section-heading">Context</div>
          <div className="trade-grid trade-grid-context">
            <Field label="Setup" className="trade-field"><Select className="trade-select" title={setupTitle} value={f.setup_type} onChange={set('setup_type')} options={TRADE_SETUPS} /></Field>
            <Field label="Session" className="trade-field"><Select className="trade-select" title={f.session} value={f.session} onChange={set('session')} options={TRADE_SESSIONS} /></Field>
            <Field label="Timeframe" className="trade-field"><Select className="trade-select" value={f.timeframe} onChange={set('timeframe')} options={TRADE_TIMEFRAMES} /></Field>
            <Field label="Type" className="trade-field"><Select className="trade-select" title={f.trade_type} value={f.trade_type} onChange={set('trade_type')} options={TRADE_TYPES} /></Field>
            <Field label="Entry time" className="trade-field"><Input type="datetime-local" value={f.entry_date} onChange={set('entry_date')} /></Field>
            <Field label="Emotion at entry" className="trade-field"><Select className="trade-select" title={f.emotions} value={f.emotions} onChange={set('emotions')} options={TRADE_EMOTIONS} /></Field>
          </div>
        </section>

        {f.status === 'closed' && (
          <section className="trade-section">
            <div className="trade-section-heading">Close</div>
            <div className="trade-grid">
              <Field label="Exit price" className="trade-field"><Input type="text" inputMode="decimal" value={f.exit_price ?? ''} onChange={set('exit_price')} className={`${invalidClass('exit_price')} trade-numeric`} /></Field>
              <Field label="Realised P&L ($)" className="trade-field"><Input type="text" inputMode="decimal" value={f.pnl ?? ''} onChange={set('pnl')} className={`${invalidClass('pnl')} trade-numeric`} /></Field>
              <Field label="Exit time" className="trade-field"><Input type="datetime-local" value={f.exit_date} onChange={set('exit_date')} /></Field>
            </div>
          </section>
        )}

        <section className="trade-section">
          <div className="trade-grid trade-grid-extra">
            <Field label="Reason for entry" className="trade-field"><Textarea data-tour="trade-form-reason" value={f.reason_for_entry} onChange={set('reason_for_entry')} placeholder="What did you see? Why here, why now?" /></Field>
            <Field label="Notes" className="trade-field"><Textarea value={f.notes} onChange={set('notes')} /></Field>
            <Field label="Mistakes" className="trade-field"><Input value={f.mistakes} onChange={set('mistakes')} placeholder="Moved stop, early entry…" /></Field>
            <Field label="Tags" className="trade-field"><Input value={Array.isArray(f.tags) ? f.tags.join(', ') : f.tags} onChange={set('tags')} placeholder="london, sweep" /></Field>
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label="Trade quality" className="trade-field"><Segmented options={['A+', 'A', 'B', 'C', 'D']} value={f.trade_quality} onChange={(v) => setF((x) => ({ ...x, trade_quality: v }))} /></Field>
            <Switch checked={f.checklist_completed} onChange={(v) => setF((x) => ({ ...x, checklist_completed: v }))} label="Pre-trade checklist completed" />
          </div>
          <Field label="Chart screenshot" className="trade-field"><ScreenshotUpload value={f.chart_image_url} onChange={(v) => setF((x) => ({ ...x, chart_image_url: v }))} /></Field>
        </section>
      </form>
    </Dialog>
  );
}
