import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Zap, X, Check } from 'lucide-react';

const EMOTION_CHIPS = [
  { id: 'calm', emoji: '😌', color: 'border-blue-700/60 hover:border-blue-500 text-blue-300 bg-blue-950/20' },
  { id: 'focused', emoji: '🎯', color: 'border-emerald-700/60 hover:border-emerald-500 text-emerald-300 bg-emerald-950/20' },
  { id: 'anxious', emoji: '😰', color: 'border-amber-700/60 hover:border-amber-500 text-amber-300 bg-amber-950/20' },
  { id: 'fomo', emoji: '🔥', color: 'border-orange-700/60 hover:border-orange-500 text-orange-300 bg-orange-950/20' },
  { id: 'frustrated', emoji: '😤', color: 'border-rose-700/60 hover:border-rose-500 text-rose-300 bg-rose-950/20' },
  { id: 'tired', emoji: '😴', color: 'border-slate-600/60 hover:border-slate-500 text-slate-300 bg-slate-800/40' },
];

function Slider({ label, value, onChange, min = 1, max = 10 }) {
  const pct = ((value - min) / (max - min)) * 100;
  const color = pct > 70 ? '#ef4444' : pct > 40 ? '#f59e0b' : '#10b981';
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[9px] text-slate-600 uppercase tracking-widest">{label}</span>
        <span className="text-[10px] font-mono font-bold text-white">{value}</span>
      </div>
      <input type="range" min={min} max={max} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ accentColor: color }}
        className="w-full h-1 appearance-none bg-slate-800 rounded-full cursor-pointer" />
    </div>
  );
}

export default function QuickCheckin({ compact = false }) {
  const [open, setOpen] = useState(false);
  const [emotion, setEmotion] = useState('calm');
  const [intensity, setIntensity] = useState(5);
  const [confidence, setConfidence] = useState(6);
  const [impulse, setImpulse] = useState(3);
  const [saved, setSaved] = useState(false);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => entities.EmotionLog.create({
      date: new Date().toISOString(),
      pre_trade_emotion: emotion,
      intensity,
      confidence_level: confidence,
      impulse_level: impulse,
      notes: `Quick check-in: ${emotion}, intensity ${intensity}`
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emotionLogs'] });
      setSaved(true);
      setTimeout(() => { setSaved(false); setOpen(false); }, 1200);
    }
  });

  if (!open) return (
    <button onClick={() => setOpen(true)}
      className={`flex items-center gap-1.5 px-3 py-2 bg-purple-600/20 border border-purple-700/40 rounded-sm text-purple-300 hover:bg-purple-600/30 hover:border-purple-600/60 transition-all text-xs font-medium ${compact ? '' : 'w-full justify-center'}`}>
      <Zap className="w-3 h-3" />
      Check-in
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-sm bg-[#0d1117] border border-slate-700/60 rounded-sm shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wider">Quick Check-in</span>
          </div>
          <button onClick={() => setOpen(false)}><X className="w-3.5 h-3.5 text-slate-600" /></button>
        </div>

        <div className="p-4 space-y-4">
          {/* Emotion chips */}
          <div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-2">How are you feeling?</div>
            <div className="grid grid-cols-3 gap-1.5">
              {EMOTION_CHIPS.map(c => (
                <button key={c.id} onClick={() => setEmotion(c.id)}
                  className={`py-2 px-2 border rounded-sm text-[10px] font-medium capitalize transition-all flex items-center justify-center gap-1 ${
                    emotion === c.id ? c.color + ' border-opacity-100' : 'border-slate-800/60 text-slate-600 hover:border-slate-700'
                  }`}>
                  <span>{c.emoji}</span> {c.id}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-3">
            <Slider label="Intensity" value={intensity} onChange={setIntensity} />
            <Slider label="Confidence" value={confidence} onChange={setConfidence} />
            <Slider label="Impulse" value={impulse} onChange={setImpulse} />
          </div>

          <button onClick={() => mutation.mutate()} disabled={mutation.isPending || saved}
            className={`w-full py-2.5 rounded-sm text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
              saved ? 'bg-emerald-600 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
            }`}>
            {saved ? <><Check className="w-3.5 h-3.5" /> Saved!</> : mutation.isPending ? 'Saving…' : 'Save Check-in'}
          </button>
        </div>
      </div>
    </div>
  );
}