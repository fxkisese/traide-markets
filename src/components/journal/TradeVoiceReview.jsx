import { AlertTriangle } from 'lucide-react';
import { Button, Field, Input, Select, Textarea } from '../ui';
import { GLOBAL_SYMBOLS } from '../nse/nseData';
import {
  TRADE_DIRECTIONS, TRADE_DROPDOWNS, TRADE_EMOTIONS, TRADE_SESSIONS, TRADE_SETUPS,
  TRADE_STATUSES, TRADE_TIMEFRAMES, TRADE_TYPES,
} from '../../lib/tradeOptions';
import { calculateRiskReward, toVoiceDateInput, validateTradeFields } from '../../lib/tradeVoice';
import { cn } from '../../lib/utils';

const LABELS = {
  symbol: 'Symbol', direction: 'Direction', account_name: 'Account', status: 'Status',
  entry_price: 'Entry price', stop_loss: 'Stop loss', take_profit: 'Take profit', quantity: 'Size (lots)',
  exit_price: 'Exit price', pnl: 'Realised P&L ($)', setup_type: 'Setup', session: 'Session',
  timeframe: 'Timeframe', trade_type: 'Type', entry_date: 'Entry time', exit_date: 'Exit time',
  emotions: 'Emotion at entry', reason_for_entry: 'Reason for entry', mistakes: 'Mistakes', tags: 'Tags',
  notes: 'Notes',
};
const NUMBERS = new Set(['entry_price', 'stop_loss', 'take_profit', 'quantity', 'exit_price', 'pnl']);
const DATES = new Set(['entry_date', 'exit_date']);
const TEXTAREAS = new Set(['reason_for_entry', 'notes']);

function confidenceTone(value) {
  return value === 'low' ? 'text-rose-300' : value === 'medium' ? 'text-amber-300' : 'text-emerald-300';
}

export default function TradeVoiceReview({ fields, confidence, accounts, livePrice, onChange, onConfirm, onRerecord, onCancel }) {
  const validation = validateTradeFields(fields, livePrice);
  const rr = calculateRiskReward(fields);
  const symbolOptions = GLOBAL_SYMBOLS.filter((item) => item.ticker !== 'VIX')
    .map((item) => ({ value: item.ticker, label: item.ticker }));
  const accountOptions = [...new Set(accounts.map((account) => account.name))]
    .map((name) => ({ value: name, label: name }));
  const dropdowns = {
    symbol: symbolOptions,
    direction: TRADE_DIRECTIONS,
    account_name: accountOptions,
    status: TRADE_STATUSES,
    setup_type: TRADE_SETUPS,
    session: TRADE_SESSIONS,
    timeframe: TRADE_TIMEFRAMES,
    trade_type: TRADE_TYPES,
    emotions: TRADE_EMOTIONS,
  };

  return (
    <section className="mb-5 rounded-xl border border-blue-500/30 bg-blue-500/5 p-4" aria-label="Review dictated trade">
      <div className="mb-3 flex items-start gap-2 text-sm font-semibold text-slate-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
        Review every value before filling the form. Empty fields are left empty.
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.keys(LABELS).map((name) => {
          const value = fields[name];
          const confidenceValue = confidence[name] || 'low';
          const error = validation.errors[name];
          const warning = validation.warnings[name];
          const bad = error || confidenceValue === 'low';
          const hint = error || warning || `Confidence: ${confidenceValue}`;
          const inputClass = cn(
            bad && 'border-rose-500/60 focus:border-rose-400',
            warning && !error && 'border-amber-500/50 focus:border-amber-400',
          );
          const label = (
            <span className="flex items-center justify-between gap-2">
              <span>{LABELS[name]}</span>
              <span className={cn('text-[10px] uppercase', confidenceTone(confidenceValue))}>{confidenceValue}</span>
            </span>
          );
          let control;
          if (dropdowns[name]) {
            const options = dropdowns[name].map((option) => (typeof option === 'string' ? { value: option, label: option } : option));
            control = (
              <Select className={inputClass} value={value ?? ''} onChange={(event) => onChange(name, event.target.value || null)}
                options={[{ value: '', label: '—' }, ...options]} aria-invalid={!!error} />
            );
          } else if (DATES.has(name)) {
            const dateValue = toVoiceDateInput(value);
            control = <Input type="datetime-local" className={inputClass} value={dateValue} onChange={(event) => onChange(name, event.target.value || null)} aria-invalid={!!error} />;
          } else if (TEXTAREAS.has(name)) {
            control = <Textarea className={inputClass} value={value ?? ''} onChange={(event) => onChange(name, event.target.value || null)} aria-invalid={!!error} />;
          } else {
            const textValue = name === 'tags' ? (Array.isArray(value) ? value.join(', ') : value ?? '') : value ?? '';
            control = (
              <Input type={NUMBERS.has(name) ? 'number' : 'text'} step={NUMBERS.has(name) ? 'any' : undefined}
                className={inputClass} value={textValue} onChange={(event) => onChange(name, event.target.value || null)} aria-invalid={!!error} />
            );
          }
          return (
            <Field key={name} label={label} className={TEXTAREAS.has(name) ? 'sm:col-span-2 lg:col-span-3' : undefined}
              hint={<span className={cn(error ? 'text-rose-300' : warning ? 'text-amber-300' : 'text-slate-500')}>{hint}</span>}>
              {control}
            </Field>
          );
        })}
        <Field label="Planned R:R">
          <div className="input flex items-center font-semibold text-slate-200">{rr == null ? '—' : `${rr.toFixed(2)}R`}</div>
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="button" variant="secondary" onClick={onRerecord}>Re-record</Button>
        <Button type="button" variant="primary" onClick={onConfirm}>Confirm and fill form</Button>
      </div>
    </section>
  );
}
