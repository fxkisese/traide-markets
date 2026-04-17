import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PANEL_TYPES, DEFAULT_SETTINGS } from './panelRegistry';

const Field = ({ label, children }) => (
  <div>
    <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">{label}</label>
    {children}
  </div>
);

const sel = 'w-full bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-sm px-2 py-1.5 focus:outline-none focus:border-slate-600';
const inp = 'w-full bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-sm px-2 py-1.5 focus:outline-none focus:border-slate-600 placeholder-slate-700';

function MarketWireSettings({ s, set }) {
  return (
    <div className="space-y-3">
      <Field label="Time Window">
        <select value={s.window} onChange={e => set({ ...s, window: +e.target.value })} className={sel}>
          {[5,15,30,60].map(v => <option key={v} value={v}>{v}m</option>)}
        </select>
      </Field>
      <Field label="Category Filter">
        <select value={s.category} onChange={e => set({ ...s, category: e.target.value })} className={sel}>
          {['All','Macro','Central Bank','Geopolitical','Liquidity','Corporate'].map(c => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Impact Filter">
        <select value={s.impact} onChange={e => set({ ...s, impact: e.target.value })} className={sel}>
          <option value="Critical">Critical only</option>
          <option value="High">High + Critical</option>
          <option value="Medium">All</option>
        </select>
      </Field>
    </div>
  );
}

function FundamentalsSettings({ s, set }) {
  return (
    <div className="space-y-3">
      <Field label="Default Symbol">
        <input value={s.symbol} onChange={e => set({ ...s, symbol: e.target.value.toUpperCase() })} placeholder="e.g. AAPL" className={inp} />
      </Field>
      <Field label="Asset Type">
        <select value={s.asset_type} onChange={e => set({ ...s, asset_type: e.target.value })} className={sel}>
          {['stocks','forex','crypto','indices','commodities'].map(t => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="explain" checked={s.explain} onChange={e => set({ ...s, explain: e.target.checked })} className="accent-blue-500" />
        <label htmlFor="explain" className="text-xs text-slate-400">Explain mode</label>
      </div>
    </div>
  );
}

function CorrelationSettings({ s, set }) {
  const [symInput, setSymInput] = useState('');
  return (
    <div className="space-y-3">
      <Field label="Timeframe">
        <select value={s.timeframe} onChange={e => set({ ...s, timeframe: e.target.value })} className={sel}>
          {['1W','1M','3M'].map(t => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Symbols (press Enter to add)">
        <div className="flex gap-1 mb-1 flex-wrap">
          {(s.symbols || []).map(sym => (
            <span key={sym} className="text-[9px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded-sm flex items-center gap-1">
              {sym}
              <button onClick={() => set({ ...s, symbols: s.symbols.filter(x => x !== sym) })} className="text-slate-600 hover:text-slate-400">×</button>
            </span>
          ))}
        </div>
        <input value={symInput} onChange={e => setSymInput(e.target.value.toUpperCase())}
          onKeyDown={e => { if (e.key === 'Enter' && symInput) { set({ ...s, symbols: [...(s.symbols||[]), symInput] }); setSymInput(''); }}}
          placeholder="Add symbol…" className={inp} />
      </Field>
    </div>
  );
}

function WatchlistSettings({ s, set }) {
  const [symInput, setSymInput] = useState('');
  return (
    <Field label="Symbols">
      <div className="flex gap-1 mb-1 flex-wrap">
        {(s.symbols || []).map(sym => (
          <span key={sym} className="text-[9px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded-sm flex items-center gap-1">
            {sym}
            <button onClick={() => set({ ...s, symbols: s.symbols.filter(x => x !== sym) })} className="text-slate-600 hover:text-slate-400">×</button>
          </span>
        ))}
      </div>
      <input value={symInput} onChange={e => setSymInput(e.target.value.toUpperCase())}
        onKeyDown={e => { if (e.key === 'Enter' && symInput) { set({ ...s, symbols: [...(s.symbols||[]), symInput] }); setSymInput(''); }}}
        placeholder="Add symbol…" className={inp} />
    </Field>
  );
}

function PerformanceSettings({ s, set }) {
  return (
    <Field label="Time Range">
      <select value={s.time_range} onChange={e => set({ ...s, time_range: e.target.value })} className={sel}>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="all">All time</option>
      </select>
    </Field>
  );
}

const SETTINGS_MAP = {
  market_wire:  MarketWireSettings,
  fundamentals: FundamentalsSettings,
  correlation:  CorrelationSettings,
  watchlist:    WatchlistSettings,
  performance:  PerformanceSettings,
  equity_curve: PerformanceSettings,
};

export default function PanelSettingsModal({ panel, onSave, onClose }) {
  const meta = PANEL_TYPES[panel.type];
  const initial = { ...(DEFAULT_SETTINGS[panel.type] || {}), ...(panel.settings || {}) };
  const [settings, setSettings] = useState(initial);
  const SettingsComponent = SETTINGS_MAP[panel.type];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#0a0d13] border border-slate-800 rounded-sm w-full max-w-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div>
            <p className="text-[9px] text-slate-700 uppercase tracking-widest">Panel Settings</p>
            <h3 className="text-sm font-semibold text-white mt-0.5">{meta?.label || panel.type}</h3>
          </div>
          <button onClick={onClose} className="text-slate-700 hover:text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4">
          {SettingsComponent
            ? <SettingsComponent s={settings} set={setSettings} />
            : <p className="text-xs text-slate-700">No configurable settings for this panel.</p>
          }
        </div>
        <div className="flex justify-end gap-2 px-4 pb-4">
          <button onClick={onClose} className="px-3 py-1.5 text-xs text-slate-600 border border-slate-800 rounded-sm hover:border-slate-700">Cancel</button>
          <button onClick={() => { onSave(settings); onClose(); }}
            className="px-4 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-sm font-medium">
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}