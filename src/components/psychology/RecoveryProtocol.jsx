import React, { useState, useEffect } from 'react';
import { computeTiltRisk } from './psychologyEngine';
import { Clock, AlertTriangle, Check } from 'lucide-react';

const STEPS = [
  { id: 1, label: '2-minute pause', desc: 'Step back. Breathe. No charts.' },
  { id: 2, label: 'Emotion check', desc: 'What are you actually feeling right now?' },
  { id: 3, label: 'Checklist ≥ 90%', desc: 'Complete pre-trade checklist before next entry.' },
  { id: 4, label: 'Reduce risk 50%', desc: 'Next 2 trades at half your normal position size.' },
];

export default function RecoveryProtocol({ trades, logs }) {
  const tilt = computeTiltRisk(trades, logs);
  const [step, setStep] = useState(0);
  const [timer, setTimer] = useState(120);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState([]);

  useEffect(() => {
    let interval;
    if (running && timer > 0) {
      interval = setInterval(() => setTimer(t => t - 1), 1000);
    } else if (timer === 0) {
      setRunning(false);
      if (!completed.includes(1)) setCompleted(c => [...c, 1]);
    }
    return () => clearInterval(interval);
  }, [running, timer]);

  if (tilt === 'Low') return null;

  const tiltColor = tilt === 'High' ? 'border-rose-700/60 bg-rose-950/10' : 'border-amber-700/60 bg-amber-950/10';
  const tiltTextColor = tilt === 'High' ? 'text-rose-400' : 'text-amber-400';

  return (
    <div className={`border rounded-sm p-4 ${tiltColor}`}>
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className={`w-4 h-4 ${tiltTextColor}`} />
        <span className={`text-[11px] font-bold uppercase tracking-widest ${tiltTextColor}`}>
          {tilt} Tilt Detected — Recovery Protocol
        </span>
      </div>

      <div className="space-y-2">
        {STEPS.map((s, i) => {
          const done = completed.includes(s.id);
          const active = i === step;
          return (
            <div key={s.id} className={`flex items-start gap-3 p-2.5 rounded-sm border transition-all ${
              done ? 'border-emerald-900/30 bg-emerald-950/10' :
              active ? 'border-slate-600/60 bg-slate-800/30' :
              'border-slate-800/40 opacity-50'
            }`}>
              <div className={`w-5 h-5 rounded-sm flex items-center justify-center flex-shrink-0 text-[9px] font-bold mt-0.5 ${
                done ? 'bg-emerald-600 text-white' : active ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-600'
              }`}>
                {done ? <Check className="w-3 h-3" /> : s.id}
              </div>
              <div className="flex-1">
                <div className={`text-[10px] font-semibold ${done ? 'text-emerald-400' : 'text-slate-300'}`}>{s.label}</div>
                <div className="text-[9px] text-slate-600">{s.desc}</div>
                {s.id === 1 && active && (
                  <div className="mt-1.5 flex items-center gap-2">
                    {running ? (
                      <div className="flex items-center gap-1.5 text-amber-400">
                        <Clock className="w-3 h-3" />
                        <span className="font-mono text-[11px] font-bold">{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, '0')}</span>
                      </div>
                    ) : (
                      <button onClick={() => { setTimer(120); setRunning(true); }}
                        className="px-2 py-1 bg-amber-600 text-white text-[9px] rounded-sm hover:bg-amber-500 transition-colors">
                        Start 2-min Timer
                      </button>
                    )}
                  </div>
                )}
              </div>
              {active && !done && s.id !== 1 && (
                <button onClick={() => { setCompleted(c => [...c, s.id]); setStep(s => Math.min(s + 1, STEPS.length - 1)); }}
                  className="text-[9px] px-2 py-1 border border-slate-700 rounded-sm text-slate-400 hover:border-slate-600 transition-colors flex-shrink-0">
                  Done
                </button>
              )}
            </div>
          );
        })}
      </div>

      {completed.length < STEPS.length && (
        <button onClick={() => setStep(s => Math.min(s + 1, STEPS.length - 1))}
          className="mt-3 w-full py-2 border border-slate-700 text-slate-400 text-xs rounded-sm hover:border-slate-600 transition-colors">
          Next Step →
        </button>
      )}
      {completed.length === STEPS.length && (
        <div className="mt-3 text-center text-[10px] text-emerald-400 font-semibold">
          ✅ Recovery protocol complete. Trade with reduced risk.
        </div>
      )}
    </div>
  );
}