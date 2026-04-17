import React from 'react';

function RiskField({ label, field, placeholder, suffix, formData, setFormData }) {
  return (
    <div>
      <label className="text-[8px] text-slate-700 uppercase tracking-widest block mb-1">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          value={formData[field] || ''}
          onChange={e => setFormData(p => ({ ...p, [field]: e.target.value }))}
          placeholder={placeholder}
          className="flex-1 px-2.5 py-1.5 bg-slate-800/60 border border-slate-700/60 rounded-sm text-[11px] text-white font-mono focus:outline-none focus:border-blue-500/60 placeholder-slate-700"
        />
        {suffix && <span className="text-[9px] text-slate-600 flex-shrink-0">{suffix}</span>}
      </div>
    </div>
  );
}

const DURATIONS = ['Scalp', 'Day Trade', 'Intraday', 'Position'];

export default function RiskProfileSettings({ formData, setFormData }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-rose-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Risk Profile</h2>
      </div>
      <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <RiskField label="Max Risk / Trade" field="max_risk_per_trade" placeholder="1" suffix="%" formData={formData} setFormData={setFormData} />
          <RiskField label="Max Daily Loss" field="max_daily_loss" placeholder="3" suffix="%" formData={formData} setFormData={setFormData} />
          <RiskField label="Max Weekly Loss" field="max_weekly_loss" placeholder="6" suffix="%" formData={formData} setFormData={setFormData} />
          <RiskField label="Target R:R" field="target_rr" placeholder="2.0" suffix=":1" formData={formData} setFormData={setFormData} />
          <div>
            <label className="text-[8px] text-slate-700 uppercase tracking-widest block mb-1">Preferred Duration</label>
            <select
              value={formData.preferred_duration || ''}
              onChange={e => setFormData(p => ({ ...p, preferred_duration: e.target.value }))}
              className="w-full px-2.5 py-1.5 bg-slate-800/60 border border-slate-700/60 rounded-sm text-[11px] text-white focus:outline-none focus:border-blue-500/60"
            >
              <option value="">Select…</option>
              {DURATIONS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}