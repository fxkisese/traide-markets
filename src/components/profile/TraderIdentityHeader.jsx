import React, { useState } from 'react';
import { Edit2, Save, X, Camera } from 'lucide-react';
import { UploadFile } from '@/api/upload';

const RANKS = [
  { min: 0, label: 'Novice', color: 'text-slate-500' },
  { min: 10, label: 'Developing', color: 'text-amber-500' },
  { min: 30, label: 'Intermediate', color: 'text-blue-400' },
  { min: 60, label: 'Advanced', color: 'text-emerald-400' },
  { min: 100, label: 'Expert', color: 'text-purple-400' },
];

function getrank(trades) {
  const n = (trades || []).filter(t => t.status === 'closed').length;
  let r = RANKS[0];
  for (const rank of RANKS) { if (n >= rank.min) r = rank; }
  return r;
}

export default function TraderIdentityHeader({ currentUser, trades, formData, setFormData, onSave, saving }) {
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const rank = getrank(trades);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const result = await UploadFile({ file });
    setFormData(prev => ({ ...prev, profile_picture: result.file_url }));
    setUploading(false);
  };

  const markets = (formData.primary_markets || []).join(' • ') || 'Not set';

  return (
    <div className="relative overflow-hidden bg-[#080c12] border border-slate-800/60 rounded-sm">
      {/* Background gradient accent */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-950/20 via-transparent to-slate-950 pointer-events-none" />

      <div className="relative p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <div className="w-20 h-20 rounded-sm border border-slate-700/60 overflow-hidden bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center">
            {formData.profile_picture
              ? <img src={formData.profile_picture} alt="Profile" className="w-full h-full object-cover" />
              : <span className="text-3xl font-bold text-white">{(currentUser?.full_name || 'T')[0].toUpperCase()}</span>
            }
          </div>
          {editing && (
            <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-600 rounded-sm flex items-center justify-center cursor-pointer hover:bg-blue-500 transition-colors">
              <Camera className="w-3 h-3 text-white" />
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          )}
        </div>

        {/* Identity info */}
        <div className="flex-1 min-w-0 space-y-1">
          {editing ? (
            <div className="space-y-2 max-w-md">
              <input value={formData.username || ''} onChange={e => setFormData(p => ({ ...p, username: e.target.value }))}
                placeholder="Username / handle"
                className="w-full px-3 py-1.5 bg-slate-800/60 border border-slate-700 rounded-sm text-sm text-white focus:outline-none focus:border-blue-500/60 placeholder-slate-600" />
              <input value={formData.trading_style || ''} onChange={e => setFormData(p => ({ ...p, trading_style: e.target.value }))}
                placeholder="Primary style (e.g. Supply & Demand)"
                className="w-full px-3 py-1.5 bg-slate-800/60 border border-slate-700 rounded-sm text-sm text-white focus:outline-none focus:border-blue-500/60 placeholder-slate-600" />
              <input value={(formData.primary_markets || []).join(', ')}
                onChange={e => setFormData(p => ({ ...p, primary_markets: e.target.value.split(',').map(s => s.trim()).filter(Boolean) }))}
                placeholder="Markets (e.g. Forex, Indices)"
                className="w-full px-3 py-1.5 bg-slate-800/60 border border-slate-700 rounded-sm text-sm text-white focus:outline-none focus:border-blue-500/60 placeholder-slate-600" />
              <input value={formData.experience || ''} onChange={e => setFormData(p => ({ ...p, experience: e.target.value }))}
                placeholder="Experience (e.g. 2 years)"
                className="w-full px-3 py-1.5 bg-slate-800/60 border border-slate-700 rounded-sm text-sm text-white focus:outline-none focus:border-blue-500/60 placeholder-slate-600" />
              <textarea value={formData.bio || ''} onChange={e => setFormData(p => ({ ...p, bio: e.target.value }))}
                placeholder="Short bio..."
                rows={2}
                className="w-full px-3 py-1.5 bg-slate-800/60 border border-slate-700 rounded-sm text-xs text-white focus:outline-none focus:border-blue-500/60 placeholder-slate-600 resize-none" />
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-xl font-bold text-white tracking-wide">{currentUser?.full_name || 'Trader'}</h1>
                {formData.username && <div className="text-[11px] text-slate-500 font-mono">@{formData.username}</div>}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div>
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Rank</div>
                  <div className={`text-[11px] font-semibold ${rank.color}`}>{rank.label}</div>
                </div>
                {formData.trading_style && (
                  <div>
                    <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Style</div>
                    <div className="text-[11px] text-white">{formData.trading_style}</div>
                  </div>
                )}
                {formData.primary_markets?.length > 0 && (
                  <div>
                    <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Markets</div>
                    <div className="text-[11px] text-white">{markets}</div>
                  </div>
                )}
                {formData.experience && (
                  <div>
                    <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Experience</div>
                    <div className="text-[11px] text-white">{formData.experience}</div>
                  </div>
                )}
              </div>
              {formData.bio && <p className="text-[11px] text-slate-500 mt-1 max-w-lg">{formData.bio}</p>}
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex-shrink-0 flex gap-2">
          {editing ? (
            <>
              <button onClick={() => { onSave(); setEditing(false); }} disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-sm transition-colors disabled:opacity-50">
                <Save className="w-3 h-3" /> {saving ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => setEditing(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-700 text-slate-400 text-xs rounded-sm hover:border-slate-600 transition-colors">
                <X className="w-3 h-3" /> Cancel
              </button>
            </>
          ) : (
            <button onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-700 text-slate-400 text-xs rounded-sm hover:border-slate-600 hover:text-white transition-colors">
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          )}
        </div>
      </div>

      {/* Stats strip */}
      <div className="relative border-t border-slate-800/60 grid grid-cols-3 divide-x divide-slate-800/60">
        {[
          { label: 'Trades Logged', value: (trades || []).filter(t => t.status === 'closed').length },
          { label: 'Open Positions', value: (trades || []).filter(t => t.status === 'open').length },
          { label: 'Accounts', value: '—' },
        ].map(s => (
          <div key={s.label} className="px-4 py-3 text-center">
            <div className="text-base font-bold font-mono text-white">{s.value}</div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}