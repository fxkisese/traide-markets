import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { UploadFile } from '@/api/upload';
import { useQuery } from '@tanstack/react-query';
import {
  X, TrendingUp, TrendingDown, ChevronRight,
  Upload, CheckSquare, Square, AlertTriangle, Shield, Loader2
} from 'lucide-react';
import KeywordLinker from './knowledge/KeywordLinker';
import LivePriceDisplay from './market/LivePriceDisplay';
import MicButton from './voice/MicButton';
import GlobalVoiceParser from './voice/GlobalVoiceParser';
import ScreenshotUpload from './journal/ScreenshotUpload';
import DetectedValuesPanel from './journal/DetectedValuesPanel';

const SYMBOL_PATTERNS = {
  forex: /^(EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF)(EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF)$/i,
  crypto: /^(BTC|ETH|SOL|XRP|ADA|DOGE|MATIC|AVAX|DOT|LINK)(USD|USDT|EUR|BTC)$/i,
  indices: /^(NQ|ES|YM|RTY|DAX|FTSE|SPX|NDX|DJI|US30|US100|US500)$/i,
};
function detectAssetType(symbol) {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (const [type, pattern] of Object.entries(SYMBOL_PATTERNS)) {
    if (pattern.test(clean)) return type;
  }
  return 'stocks';
}

function autoSession(dateStr) {
  if (!dateStr) return '';
  const h = new Date(dateStr).getUTCHours();
  if (h >= 0 && h < 8) return 'Asian';
  if (h >= 8 && h < 12) return 'London';
  if (h >= 12 && h < 17) return 'London/NY Overlap';
  if (h >= 17 && h < 22) return 'New York';
  return 'Asian';
}

const STEPS = ['Execution', 'Context', 'Review'];

const EMOTION_OPTS = ['Calm', 'Confident', 'Anxious', 'Fearful', 'Excited', 'Frustrated', 'Neutral', 'Disciplined', 'Impulsive'];
const MISTAKE_OPTS = ['Revenge trade', 'No setup', 'Overleveraged', 'Early entry', 'Late entry', 'Moved SL', 'Ignored plan', 'FOMO', 'Overtrade'];
const SETUP_OPTS = ['Supply & Demand', 'Order Block', 'Breakout', 'Continuation', 'Mean Reversion', 'Liquidity Sweep', 'Fair Value Gap', 'Trend Follow', 'Support/Resistance'];
const QUALITY_META = {
  'A+': { color: 'emerald', label: 'Perfect execution' },
  'A':  { color: 'emerald', label: 'Solid execution' },
  'B':  { color: 'blue',    label: 'Minor deviations' },
  'C':  { color: 'amber',   label: 'Poor execution' },
  'D':  { color: 'rose',    label: 'Should not have taken' },
};

function ToggleTag({ label, active, onClick, color = 'slate' }) {
  const colors = {
    slate:   active ? 'border-slate-500 bg-slate-800 text-slate-200' : 'border-slate-800 text-slate-600 hover:border-slate-700',
    rose:    active ? 'border-rose-700 bg-rose-950/40 text-rose-400' : 'border-slate-800 text-slate-600 hover:border-slate-700',
    violet:  active ? 'border-violet-700 bg-violet-950/40 text-violet-400' : 'border-slate-800 text-slate-600 hover:border-slate-700',
  };
  return (
    <button type="button" onClick={onClick}
      className={`text-[10px] px-2 py-1 border rounded-sm transition-all ${colors[color]}`}>
      {label}
    </button>
  );
}

function Field({ label, required, children, hint }) {
  return (
    <div>
      <label className="text-[10px] text-slate-600 uppercase tracking-widest block mb-1.5">
        {label}{required && <span className="text-rose-600 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-slate-700 mt-1">{hint}</p>}
    </div>
  );
}

function iField(cls) {
  return `w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-sm px-3 py-2 focus:outline-none focus:border-blue-500/60 placeholder:text-slate-800 ${cls || ''}`;
}

export function TradeEntryModal({ accountId, onClose, onSuccess, editTrade = null }) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dupWarning, setDupWarning] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [screenshotAnalysis, setScreenshotAnalysis] = useState(null);

  const [fd, setFd] = useState({
    symbol: editTrade?.symbol || '',
    asset_type: editTrade?.asset_type || 'forex',
    direction: editTrade?.direction || 'Long',
    status: editTrade?.status || 'closed',
    entry_price: editTrade?.entry_price ?? '',
    exit_price: editTrade?.exit_price ?? '',
    current_price: editTrade?.current_price ?? '',
    quantity: editTrade?.quantity ?? '',
    stop_loss: editTrade?.stop_loss ?? '',
    take_profit: editTrade?.take_profit ?? '',
    pnl: editTrade?.pnl ?? '',
    unrealized_pnl: editTrade?.unrealized_pnl ?? '',
    entry_date: editTrade?.entry_date ? new Date(editTrade.entry_date).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
    exit_date: editTrade?.exit_date ? new Date(editTrade.exit_date).toISOString().slice(0, 16) : '',
    setup_type: editTrade?.setup_type || '',
    timeframe: editTrade?.timeframe || '',
    session: editTrade?.session || '',
    trade_type: editTrade?.trade_type || '',
    reason_for_entry: editTrade?.reason_for_entry || '',
    chart_image_url: editTrade?.chart_image_url || '',
    notes: editTrade?.notes || '',
    mistakes: editTrade?.mistakes || '',
    trade_quality: editTrade?.trade_quality || '',
    emotions: editTrade?.emotions || [],
    tags: editTrade?.tags || [],
    rr_ratio: editTrade?.rr_ratio ?? '',
    checklist_completed: editTrade?.checklist_completed || [],
  });

  const set = (k, v) => setFd(prev => ({ ...prev, [k]: v }));
  const toggleArr = (k, v) => setFd(prev => {
    const arr = prev[k] || [];
    return { ...prev, [k]: arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v] };
  });

  // Auto-detect asset type
  useEffect(() => {
    if (fd.symbol) set('asset_type', detectAssetType(fd.symbol));
  }, [fd.symbol]);

  // Auto-session from entry time
  useEffect(() => {
    if (fd.entry_date && !editTrade?.session) set('session', autoSession(fd.entry_date));
  }, [fd.entry_date]);

  // Auto-calc P&L
  useEffect(() => {
    const entry = parseFloat(fd.entry_price);
    const qty = parseFloat(fd.quantity);
    if (!entry || !qty) return;
    if (fd.status === 'closed' && fd.exit_price) {
      const exit = parseFloat(fd.exit_price);
      if (exit) {
        const diff = fd.direction === 'Long' ? exit - entry : entry - exit;
        set('pnl', (diff * qty).toFixed(2));
      }
    } else if (fd.status === 'open' && fd.current_price) {
      const cur = parseFloat(fd.current_price);
      if (cur) {
        const diff = fd.direction === 'Long' ? cur - entry : entry - cur;
        set('unrealized_pnl', (diff * qty).toFixed(2));
      }
    }
  }, [fd.entry_price, fd.exit_price, fd.current_price, fd.quantity, fd.direction, fd.status]);

  // Auto-calc R:R
  useEffect(() => {
    const entry = parseFloat(fd.entry_price);
    const sl = parseFloat(fd.stop_loss);
    const tp = parseFloat(fd.take_profit);
    if (entry && sl && tp) {
      const risk = Math.abs(entry - sl);
      const reward = Math.abs(tp - entry);
      if (risk > 0) set('rr_ratio', (reward / risk).toFixed(2));
    }
  }, [fd.entry_price, fd.stop_loss, fd.take_profit]);

  const { data: checklistItems = [] } = useQuery({
    queryKey: ['checklist'],
    queryFn: () => entities.ChecklistItem.list('order'),
    initialData: []
  });

  const activeItems = checklistItems.filter(i => i.is_active);
  const checklistScore = activeItems.length > 0 ? Math.round((fd.checklist_completed.length / activeItems.length) * 100) : 0;

  // Derived risk values
  const entry = parseFloat(fd.entry_price) || 0;
  const sl = parseFloat(fd.stop_loss) || 0;
  const qty = parseFloat(fd.quantity) || 0;
  const riskDollar = entry && sl && qty ? Math.abs(entry - sl) * qty : null;
  const displayPnl = fd.status === 'closed' ? parseFloat(fd.pnl) : parseFloat(fd.unrealized_pnl);

  // Validation
  const validate = () => {
    if (!fd.symbol) return 'Symbol is required.';
    if (!fd.entry_price || parseFloat(fd.entry_price) <= 0) return 'Entry price must be a positive number.';
    if (!fd.quantity || parseFloat(fd.quantity) <= 0) return 'Quantity/size is required.';
    if (!fd.entry_date) return 'Entry date/time is required.';
    if (fd.status === 'closed') {
      if (!fd.exit_price || parseFloat(fd.exit_price) <= 0) return 'Exit price is required for closed trades.';
      if (fd.exit_date && new Date(fd.exit_date) <= new Date(fd.entry_date)) return 'Exit time must be after entry time.';
    }
    if (fd.stop_loss && fd.direction === 'Long' && parseFloat(fd.stop_loss) >= entry) return 'Stop loss must be below entry for Long trades.';
    if (fd.stop_loss && fd.direction === 'Short' && parseFloat(fd.stop_loss) <= entry) return 'Stop loss must be above entry for Short trades.';
    if (fd.take_profit && fd.direction === 'Long' && parseFloat(fd.take_profit) <= entry) return 'Take profit must be above entry for Long trades.';
    if (fd.take_profit && fd.direction === 'Short' && parseFloat(fd.take_profit) >= entry) return 'Take profit must be below entry for Short trades.';
    return null;
  };

  const validateStep0 = () => {
    if (!fd.symbol) return 'Symbol is required.';
    if (!fd.entry_price || parseFloat(fd.entry_price) <= 0) return 'Entry price is required.';
    if (!fd.quantity || parseFloat(fd.quantity) <= 0) return 'Size/quantity is required.';
    if (fd.status === 'closed' && (!fd.exit_price || parseFloat(fd.exit_price) <= 0)) return 'Exit price is required for closed trades.';
    return null;
  };

  const handleNext = () => {
    setError('');
    if (step === 0) {
      const e = validateStep0();
      if (e) { setError(e); return; }
    }
    setStep(s => Math.min(s + 1, 2));
  };

  const buildTradeData = () => ({
    account_id: accountId,
    symbol: fd.symbol.toUpperCase().trim(),
    asset_type: fd.asset_type,
    direction: fd.direction,
    status: fd.status,
    entry_price: parseFloat(fd.entry_price) || 0,
    exit_price: fd.status === 'closed' ? parseFloat(fd.exit_price) || 0 : null,
    current_price: fd.status === 'open' ? parseFloat(fd.current_price) || null : null,
    quantity: parseFloat(fd.quantity) || 0,
    stop_loss: fd.stop_loss ? parseFloat(fd.stop_loss) : null,
    take_profit: fd.take_profit ? parseFloat(fd.take_profit) : null,
    pnl: fd.status === 'closed' ? parseFloat(fd.pnl) || 0 : null,
    unrealized_pnl: fd.status === 'open' ? parseFloat(fd.unrealized_pnl) || null : null,
    entry_date: new Date(fd.entry_date).toISOString(),
    exit_date: fd.status === 'closed' && fd.exit_date ? new Date(fd.exit_date).toISOString() : null,
    setup_type: fd.setup_type || null,
    timeframe: fd.timeframe || null,
    session: fd.session || null,
    trade_type: fd.trade_type || null,
    reason_for_entry: fd.reason_for_entry || null,
    notes: fd.notes || null,
    mistakes: fd.mistakes || null,
    trade_quality: fd.trade_quality || null,
    emotions: fd.emotions,
    tags: fd.tags,
    rr_ratio: fd.rr_ratio ? parseFloat(fd.rr_ratio) : null,
    chart_image_url: fd.chart_image_url || null,
    checklist_completed: fd.checklist_completed,
  });

  const checkDuplicate = async () => {
    if (editTrade) return false;
    const existing = await entities.Trade.filter({ account_id: accountId });
    const entryMin = new Date(fd.entry_date);
    entryMin.setSeconds(0, 0);
    const match = existing.find(t =>
      t.symbol === fd.symbol.toUpperCase() &&
      t.direction === fd.direction &&
      Math.abs(t.entry_price - parseFloat(fd.entry_price)) < 0.001 &&
      Math.abs(new Date(t.entry_date) - entryMin) < 60000
    );
    return match || false;
  };

  const handleSave = async (force = false) => {
    setError('');
    const validErr = validate();
    if (validErr) { setError(validErr); return; }

    setSaving(true);
    if (!force && !editTrade) {
      const dup = await checkDuplicate();
      if (dup) {
        setSaving(false);
        setDupWarning(dup);
        return;
      }
    }

    const data = buildTradeData();
    if (editTrade) {
      await entities.Trade.update(editTrade.id, data);
    } else {
      await entities.Trade.create(data);
    }
    setSaving(false);
    onSuccess();
    onClose();
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const result = await UploadFile({ file });
    set('chart_image_url', result.file_url);
    setUploading(false);
  };

  const catColors = {
    supply_demand: 'border-blue-900/30',
    risk_management: 'border-emerald-900/30',
    psychology: 'border-violet-900/30',
    timing: 'border-amber-900/30',
    general: 'border-slate-800',
  };
  const itemsByCategory = ['supply_demand', 'risk_management', 'psychology', 'timing', 'general'].map(cat => ({
    cat, label: cat.replace('_', ' '), items: activeItems.filter(i => i.category === cat)
  })).filter(g => g.items.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-[#0a0d13] border border-slate-800/80 w-full sm:max-w-2xl sm:rounded-sm max-h-[95vh] flex flex-col">
        {/* Global voice parser — step 0 only shown at top */}
        {step === 0 && (
          <div className="px-5 pt-4 flex-shrink-0">
            <GlobalVoiceParser onApply={(parsed) => {
              setFd(prev => ({
                ...prev,
                ...Object.fromEntries(Object.entries(parsed).filter(([k]) => k in prev)),
                emotions: parsed.emotions || prev.emotions,
                tags: parsed.tags || prev.tags,
                entry_price: parsed.entry_price ? String(parsed.entry_price) : prev.entry_price,
                stop_loss: parsed.stop_loss ? String(parsed.stop_loss) : prev.stop_loss,
                take_profit: parsed.take_profit ? String(parsed.take_profit) : prev.take_profit,
              }));
              setStep(0);
            }} />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/60 flex-shrink-0">
          <div>
            <p className="text-[9px] text-slate-700 uppercase tracking-widest">{editTrade ? 'Amend Execution' : 'New Execution Ticket'}</p>
            <h2 className="text-sm font-bold text-white mt-0.5">
              {fd.symbol ? `${fd.symbol} · ${fd.direction}` : 'Trade Entry'}
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-700 hover:text-slate-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex border-b border-slate-800/60 flex-shrink-0">
          {STEPS.map((s, i) => (
            <div key={s} className={`flex-1 py-2.5 text-center text-[9px] uppercase tracking-widest font-medium transition-all border-b-2 ${
              i === step ? 'text-blue-400 border-blue-500' : i < step ? 'text-slate-500 border-slate-700' : 'text-slate-800 border-transparent'
            }`}>
              <span className="mr-1.5 font-mono">{i + 1}</span>{s}
            </div>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-5 mt-4 flex items-center gap-2 bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs px-3 py-2 rounded-sm flex-shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /> {error}
          </div>
        )}

        {/* Duplicate warning */}
        {dupWarning && (
          <div className="mx-5 mt-4 p-3 bg-amber-950/30 border border-amber-800/40 rounded-sm flex-shrink-0">
            <p className="text-xs text-amber-400 mb-2 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Possible duplicate trade detected.</p>
            <p className="text-[10px] text-slate-600 mb-3">A trade with the same symbol, direction and entry price was logged recently.</p>
            <div className="flex gap-2">
              <button onClick={() => setDupWarning(null)} className="px-3 py-1.5 border border-slate-800 text-slate-500 text-xs rounded-sm hover:border-slate-700">Cancel</button>
              <button onClick={() => { setDupWarning(null); handleSave(true); }} className="px-3 py-1.5 border border-amber-800/60 text-amber-400 text-xs rounded-sm hover:bg-amber-950/40">Save Anyway</button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">

          {/* ─── STEP 0: EXECUTION ─── */}
          {step === 0 && (
            <>
              {/* Screenshot Upload Section */}
              <div className="p-4 bg-slate-900/20 border border-slate-800/40 rounded-sm">
                <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-3">Auto-Extract from Chart Screenshot</div>
                <ScreenshotUpload onAnalysisComplete={(result) => {
                  setScreenshotAnalysis(result.analysis);
                  set('chart_image_url', result.screenshot_url);
                }} />
                {screenshotAnalysis && (
                  <div className="mt-3">
                    <DetectedValuesPanel analysis={screenshotAnalysis} onApply={(data) => {
                      if (data.symbol) set('symbol', data.symbol);
                      if (data.direction && data.direction !== 'uncertain') set('direction', data.direction);
                      if (data.entry_price) set('entry_price', String(data.entry_price));
                      if (data.stop_loss) set('stop_loss', String(data.stop_loss));
                      if (data.take_profit) set('take_profit', String(data.take_profit));
                      if (data.timeframe) set('timeframe', data.timeframe);
                      if (data.setup_type) set('setup_type', data.setup_type);
                      setScreenshotAnalysis(null);
                    }} />
                  </div>
                )}
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800/60"></div>
                </div>
                <div className="relative flex justify-center text-[8px] text-slate-700 uppercase tracking-widest">
                  <span className="px-2 bg-[#0a0d13]">or enter manually</span>
                </div>
              </div>

              {/* Status + Direction */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Status" required>
                  <div className="flex gap-2">
                    {['closed', 'open'].map(s => (
                      <button key={s} type="button" onClick={() => set('status', s)}
                        className={`flex-1 py-2 text-xs border rounded-sm transition-all font-medium ${
                          fd.status === s ? (s === 'open' ? 'border-blue-500/60 bg-blue-950/30 text-blue-400' : 'border-violet-500/60 bg-violet-950/30 text-violet-400') : 'border-slate-800 text-slate-600 hover:border-slate-700'
                        }`}>
                        {s.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Direction" required>
                  <div className="flex gap-2">
                    {['Long', 'Short'].map(d => (
                      <button key={d} type="button" onClick={() => set('direction', d)}
                        className={`flex-1 py-2 text-xs border rounded-sm transition-all font-medium flex items-center justify-center gap-1 ${
                          fd.direction === d ? (d === 'Long' ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-400' : 'border-rose-500/60 bg-rose-950/30 text-rose-400') : 'border-slate-800 text-slate-600 hover:border-slate-700'
                        }`}>
                        {d === 'Long' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />} {d}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>

              {/* Symbol + Type */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <Field label="Symbol" required>
                    <input value={fd.symbol} onChange={e => set('symbol', e.target.value.toUpperCase())}
                      placeholder="EURUSD, NQ, XAUUSD…" className={iField('uppercase font-mono')} />
                  </Field>
                </div>
                <Field label="Market">
                  <select value={fd.asset_type} onChange={e => set('asset_type', e.target.value)} className={iField()}>
                    {['forex','indices','crypto','stocks','commodities'].map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
                  </select>
                </Field>
              </div>

              {/* Prices */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Entry Price" required>
                  <input type="number" step="0.00001" value={fd.entry_price} onChange={e => set('entry_price', e.target.value)} className={iField('font-mono')} placeholder="0.00000" />
                </Field>
                {fd.status === 'closed' ? (
                  <Field label="Exit Price" required>
                    <input type="number" step="0.00001" value={fd.exit_price} onChange={e => set('exit_price', e.target.value)} className={iField('font-mono')} placeholder="0.00000" />
                  </Field>
                ) : (
                  <Field label="Current Price">
                    <input type="number" step="0.00001" value={fd.current_price} onChange={e => set('current_price', e.target.value)} className={iField('font-mono')} placeholder="0.00000" />
                  </Field>
                )}
              </div>

              {/* Size + Dates */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Size / Qty" required>
                  <input type="number" step="0.01" value={fd.quantity} onChange={e => set('quantity', e.target.value)} className={iField('font-mono')} placeholder="0.01" />
                </Field>
                <Field label="Entry Date/Time" required>
                  <input type="datetime-local" value={fd.entry_date} onChange={e => set('entry_date', e.target.value)} className={iField()} />
                </Field>
                {fd.status === 'closed' && (
                  <Field label="Exit Date/Time">
                    <input type="datetime-local" value={fd.exit_date} onChange={e => set('exit_date', e.target.value)} className={iField()} />
                  </Field>
                )}
              </div>

              {/* Live price widget */}
              {fd.symbol && (
                <LivePriceDisplay
                  symbol={fd.symbol}
                  assetType={fd.asset_type}
                  onUsePrice={(p) => {
                    if (fd.status === 'open') {
                      set('current_price', String(p));
                    } else {
                      if (!fd.entry_price) set('entry_price', String(p));
                      else set('exit_price', String(p));
                    }
                  }}
                />
              )}

              {/* SL / TP */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Stop Loss" hint={fd.direction === 'Long' ? 'Must be below entry' : 'Must be above entry'}>
                  <input type="number" step="0.00001" value={fd.stop_loss} onChange={e => set('stop_loss', e.target.value)} className={iField('font-mono')} placeholder="Optional" />
                </Field>
                <Field label="Take Profit" hint={fd.direction === 'Long' ? 'Must be above entry' : 'Must be below entry'}>
                  <input type="number" step="0.00001" value={fd.take_profit} onChange={e => set('take_profit', e.target.value)} className={iField('font-mono')} placeholder="Optional" />
                </Field>
              </div>

              {/* Risk mini-panel */}
              <div className="p-3 bg-[#0d1117] border border-slate-800/80 rounded-sm">
                <div className="flex items-center gap-1.5 mb-3">
                  <Shield className="w-3 h-3 text-slate-600" />
                  <span className="text-[9px] text-slate-600 uppercase tracking-widest">Risk Snapshot</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <div className="text-[9px] text-slate-700 mb-1">P&L</div>
                    <div className={`text-sm font-mono font-bold ${displayPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isNaN(displayPnl) || displayPnl === 0 ? '—' : `${displayPnl > 0 ? '+' : ''}$${Math.abs(displayPnl).toFixed(2)}`}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-700 mb-1">$ Risk (SL)</div>
                    <div className="text-sm font-mono font-bold text-amber-400">
                      {riskDollar !== null ? `$${riskDollar.toFixed(2)}` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-700 mb-1">R:R</div>
                    <div className={`text-sm font-mono font-bold ${parseFloat(fd.rr_ratio) >= 2 ? 'text-emerald-400' : parseFloat(fd.rr_ratio) >= 1 ? 'text-amber-400' : 'text-slate-600'}`}>
                      {fd.rr_ratio ? `${fd.rr_ratio}:1` : '—'}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ─── STEP 1: CONTEXT ─── */}
          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Strategy / Setup">
                  <select value={fd.setup_type} onChange={e => set('setup_type', e.target.value)} className={iField()}>
                    <option value="">Select or type below…</option>
                    {SETUP_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Custom Setup">
                  <input value={fd.setup_type} onChange={e => set('setup_type', e.target.value)} className={iField()} placeholder="Or type custom…" />
                </Field>
                <Field label="Timeframe">
                  <select value={fd.timeframe} onChange={e => set('timeframe', e.target.value)} className={iField()}>
                    <option value="">Select…</option>
                    {['1m','3m','5m','15m','30m','1h','2h','4h','8h','1D','1W'].map(tf => <option key={tf}>{tf}</option>)}
                  </select>
                </Field>
                <Field label="Session">
                  <select value={fd.session} onChange={e => set('session', e.target.value)} className={iField()}>
                    <option value="">Select…</option>
                    {['Asian','London','New York','London/NY Overlap','Pre-Market','After-Hours'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Trade Type">
                  <select value={fd.trade_type} onChange={e => set('trade_type', e.target.value)} className={iField()}>
                    <option value="">Select…</option>
                    {['Scalp','Day Trade','Intraday','Position'].map(t => <option key={t}>{t}</option>)}
                  </select>
                </Field>
              </div>

              <Field label="Reason for Entry">
                <div className="relative">
                  <textarea value={fd.reason_for_entry} onChange={e => set('reason_for_entry', e.target.value)}
                    placeholder="What confluences confirmed this entry?" rows={3}
                    className={`${iField()} resize-none pr-8`} />
                  <div className="absolute top-2 right-2">
                    <MicButton onInsert={t => set('reason_for_entry', fd.reason_for_entry ? fd.reason_for_entry + ' ' + t : t)} placeholder="Dictate your entry reason…" />
                  </div>
                </div>
              </Field>

              <Field label="Notes">
                <div className="relative">
                  <textarea value={fd.notes} onChange={e => set('notes', e.target.value)}
                    placeholder="Observations, market context…" rows={3}
                    className={`${iField()} resize-none pr-8`} />
                  <div className="absolute top-2 right-2">
                    <MicButton onInsert={t => set('notes', fd.notes ? fd.notes + ' ' + t : t)} placeholder="Dictate notes…" />
                  </div>
                </div>
              </Field>

              {/* Chart upload */}
              <Field label="Chart Screenshot">
                <div className="border border-dashed border-slate-800 rounded-sm p-4 text-center hover:border-slate-700 transition-colors">
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" id="chart-up" />
                  <label htmlFor="chart-up" className="cursor-pointer">
                    {uploading ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-slate-600"><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</div>
                    ) : fd.chart_image_url ? (
                      <img src={fd.chart_image_url} alt="Chart" className="max-h-32 mx-auto rounded-sm" />
                    ) : (
                      <div className="text-xs text-slate-700">
                        <Upload className="w-5 h-5 mx-auto mb-1" />Click to upload
                      </div>
                    )}
                  </label>
                </div>
              </Field>

              {(fd.notes || fd.reason_for_entry) && (
                <KeywordLinker text={`${fd.notes} ${fd.reason_for_entry}`} tradeId={editTrade?.id} />
              )}
            </>
          )}

          {/* ─── STEP 2: REVIEW ─── */}
          {step === 2 && (
            <>
              {/* Quality Grade */}
              <Field label="Execution Quality">
                <div className="flex gap-2">
                  {Object.entries(QUALITY_META).map(([q, meta]) => {
                    const active = fd.trade_quality === q;
                    const c = { emerald: 'border-emerald-600/60 bg-emerald-950/30 text-emerald-400', blue: 'border-blue-600/60 bg-blue-950/30 text-blue-400', amber: 'border-amber-600/60 bg-amber-950/30 text-amber-400', rose: 'border-rose-600/60 bg-rose-950/30 text-rose-400' }[meta.color];
                    return (
                      <button key={q} type="button" onClick={() => set('trade_quality', fd.trade_quality === q ? '' : q)}
                        className={`flex-1 py-2 text-xs font-bold border rounded-sm transition-all ${active ? c : 'border-slate-800 text-slate-700 hover:border-slate-700'}`}>
                        {q}
                      </button>
                    );
                  })}
                </div>
                {fd.trade_quality && <p className="text-[10px] text-slate-700 mt-1">{QUALITY_META[fd.trade_quality]?.label}</p>}
              </Field>

              {/* Mistakes */}
              <Field label="Execution Errors (select all that apply)">
                <div className="flex flex-wrap gap-1.5">
                  {MISTAKE_OPTS.map(m => (
                    <ToggleTag key={m} label={m} active={fd.tags.includes(m)} onClick={() => toggleArr('tags', m)} color="rose" />
                  ))}
                </div>
                <div className="relative mt-2">
                  <textarea value={fd.mistakes} onChange={e => set('mistakes', e.target.value)}
                    placeholder="Additional notes on mistakes…" rows={2}
                    className={`${iField()} resize-none pr-8`} />
                  <div className="absolute top-2 right-2">
                    <MicButton onInsert={t => set('mistakes', fd.mistakes ? fd.mistakes + ' ' + t : t)} placeholder="Dictate mistakes…" />
                  </div>
                </div>
              </Field>

              {/* Emotions */}
              <Field label="Emotional State">
                <div className="flex flex-wrap gap-1.5">
                  {EMOTION_OPTS.map(e => (
                    <ToggleTag key={e} label={e} active={fd.emotions.includes(e)} onClick={() => toggleArr('emotions', e)} color="violet" />
                  ))}
                </div>
              </Field>

              {/* Checklist */}
              <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-600" />
                    <span className="text-[10px] text-slate-600 uppercase tracking-widest">Pre-Trade Checklist</span>
                  </div>
                  <div className={`text-[10px] font-mono font-semibold ${checklistScore >= 80 ? 'text-emerald-400' : checklistScore >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
                    {fd.checklist_completed.length}/{activeItems.length} · {checklistScore}%
                  </div>
                </div>
                {checklistScore < 70 && fd.checklist_completed.length > 0 && (
                  <div className="mb-3 text-[10px] text-amber-500 flex items-center gap-1.5">
                    <AlertTriangle className="w-3 h-3" /> Low compliance — review before executing.
                  </div>
                )}
                <div className="space-y-3">
                  {itemsByCategory.map(({ cat, label, items }) => (
                    <div key={cat}>
                      <div className={`text-[9px] text-slate-700 uppercase tracking-widest mb-1.5 pl-0.5 border-l-2 ${catColors[cat]} pl-2`}>{label}</div>
                      <div className="space-y-1">
                        {items.map(item => {
                          const checked = fd.checklist_completed.includes(item.id);
                          return (
                            <div key={item.id} onClick={() => setFd(prev => ({
                              ...prev,
                              checklist_completed: checked
                                ? prev.checklist_completed.filter(x => x !== item.id)
                                : [...prev.checklist_completed, item.id]
                            }))}
                              className="flex items-center gap-2.5 py-1 cursor-pointer group">
                              {checked
                                ? <CheckSquare className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                                : <Square className="w-3.5 h-3.5 text-slate-800 group-hover:text-slate-600 flex-shrink-0" />
                              }
                              <span className={`text-xs ${checked ? 'text-slate-400' : 'text-slate-700'}`}>{item.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {activeItems.length === 0 && (
                    <p className="text-xs text-slate-800 text-center py-4">No checklist items — add items in the Checklist page.</p>
                  )}
                </div>
              </div>

              {/* Confirmation Summary */}
              <div className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm">
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-3">Execution Summary</div>
                <div className="space-y-2">
                  {[
                    { label: 'Instrument', value: `${fd.symbol} · ${fd.direction} · ${fd.asset_type}` },
                    { label: 'Entry', value: fd.entry_price },
                    { label: fd.status === 'closed' ? 'Exit' : 'Status', value: fd.status === 'closed' ? fd.exit_price : 'Open position' },
                    { label: 'Size', value: fd.quantity },
                    { label: 'P&L', value: isNaN(displayPnl) || displayPnl === 0 ? '—' : `${displayPnl > 0 ? '+' : ''}$${Math.abs(displayPnl).toFixed(2)}` },
                    { label: 'R:R', value: fd.rr_ratio ? `${fd.rr_ratio}:1` : '—' },
                    { label: 'Quality', value: fd.trade_quality || 'Not graded' },
                    { label: 'Setup', value: fd.setup_type || '—' },
                    { label: 'Checklist', value: `${checklistScore}% compliance` },
                  ].map(r => (
                    <div key={r.label} className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-700">{r.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">{r.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-slate-800/60 flex-shrink-0">
          <button
            type="button"
            onClick={() => step === 0 ? onClose() : setStep(s => s - 1)}
            className="text-xs text-slate-600 hover:text-slate-400 transition-colors"
          >
            {step === 0 ? 'Discard Draft' : '← Back'}
          </button>

          <div className="flex gap-2">
            {step < 2 ? (
              <button type="button" onClick={handleNext}
                className="flex items-center gap-1.5 px-5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-medium rounded-sm transition-all">
                Continue <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="flex items-center gap-1.5 px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-sm transition-all"
              >
                {saving ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Logging…</> : (editTrade ? 'Update Execution' : 'Confirm & Log Trade')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}