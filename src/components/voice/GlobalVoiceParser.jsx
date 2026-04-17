import React, { useState } from 'react';
import { Mic, MicOff, Check, X, Zap } from 'lucide-react';
import { useVoiceInput } from './useVoiceInput';
import { InvokeLLM } from '@/api/llm';

/**
 * GlobalVoiceParser — listens to a full trade summary and parses it into structured fields.
 * onApply(parsedFields) — called when user confirms.
 */
export default function GlobalVoiceParser({ onApply }) {
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState(null);
  const [showPanel, setShowPanel] = useState(false);

  const { listening, transcript, error, supported, toggle, stop, clear } = useVoiceInput();

  const handleToggle = () => {
    if (!showPanel) setShowPanel(true);
    toggle();
  };

  const handleParse = async () => {
    if (!transcript) return;
    setParsing(true);
    const result = await InvokeLLM({
      prompt: `Parse this trade dictation into structured fields: "${transcript}"

Extract whatever is mentioned. Return null for missing fields.`,
      response_json_schema: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          direction: { type: 'string', enum: ['Long', 'Short'] },
          entry_price: { type: 'number' },
          stop_loss: { type: 'number' },
          take_profit: { type: 'number' },
          setup_type: { type: 'string' },
          session: { type: 'string' },
          reason_for_entry: { type: 'string' },
          notes: { type: 'string' },
          mistakes: { type: 'string' },
          emotions: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          trade_quality: { type: 'string' },
          timeframe: { type: 'string' },
        }
      }
    });
    setParsing(false);
    // Remove null/undefined fields
    const clean = Object.fromEntries(Object.entries(result).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    setParsed(clean);
    stop();
  };

  const handleApply = () => {
    if (parsed) onApply(parsed);
    setParsed(null);
    clear();
    setShowPanel(false);
  };

  const handleDiscard = () => {
    setParsed(null);
    clear();
    stop();
    setShowPanel(false);
  };

  if (!supported) return null;

  const FIELD_LABELS = {
    symbol: 'Symbol', direction: 'Direction', entry_price: 'Entry Price', stop_loss: 'Stop Loss',
    take_profit: 'Take Profit', setup_type: 'Setup', session: 'Session', reason_for_entry: 'Entry Reason',
    notes: 'Notes', mistakes: 'Mistakes', emotions: 'Emotions', tags: 'Tags', trade_quality: 'Quality', timeframe: 'Timeframe',
  };

  return (
    <div>
      <button type="button" onClick={handleToggle}
        className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs rounded-sm transition-all ${
          listening ? 'border-rose-700/60 bg-rose-950/20 text-rose-400' : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-400'
        }`}>
        {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        {listening ? 'Stop dictation' : 'Dictate full trade'}
      </button>

      {showPanel && (
        <div className="mt-3 p-4 bg-[#0a0d13] border border-slate-800 rounded-sm">
          {listening && (
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-[10px] text-slate-600 uppercase tracking-widest">Listening — speak your full trade…</span>
            </div>
          )}

          {transcript && !parsed && (
            <div className="mb-3">
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1.5">Transcript</div>
              <p className="text-xs text-slate-400 leading-relaxed bg-slate-900/60 border border-slate-800/60 p-2 rounded-sm">{transcript}</p>
              <button onClick={handleParse} disabled={parsing}
                className="mt-2 flex items-center gap-1.5 px-3 py-1.5 border border-blue-900/40 text-blue-400 text-xs rounded-sm hover:bg-blue-950/30 transition-all disabled:opacity-40">
                <Zap className="w-3 h-3" /> {parsing ? 'Parsing…' : 'Parse into fields'}
              </button>
            </div>
          )}

          {parsed && (
            <div className="mb-3">
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-2">Detected Fields — Review before applying</div>
              <div className="space-y-1.5">
                {Object.entries(parsed).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-1 border-b border-slate-800/40 last:border-0">
                    <span className="text-[10px] text-slate-600">{FIELD_LABELS[k] || k}</span>
                    <span className="text-[10px] font-mono text-slate-300">{Array.isArray(v) ? v.join(', ') : String(v)}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={handleApply}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-emerald-900/40 text-emerald-400 text-xs rounded-sm hover:bg-emerald-950/30 transition-all">
                  <Check className="w-3 h-3" /> Apply All
                </button>
                <button onClick={handleDiscard}
                  className="flex items-center justify-center gap-1 px-3 py-1.5 border border-slate-800 text-slate-600 text-xs rounded-sm hover:border-slate-700 transition-all">
                  <X className="w-3 h-3" /> Discard
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-[10px] text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}