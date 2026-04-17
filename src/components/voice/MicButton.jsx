import React, { useState } from 'react';
import { Mic, MicOff, Check, X } from 'lucide-react';
import { useVoiceInput } from './useVoiceInput';

/**
 * MicButton — attaches to a text field.
 * Props:
 *   onInsert(text): called when user confirms transcript
 *   onCommand(cmd): called for structured voice commands
 *   placeholder: hint shown in preview
 */
export default function MicButton({ onInsert, onCommand, placeholder = 'Listening…', className = '' }) {
  const [showPreview, setShowPreview] = useState(false);

  const { listening, transcript, error, supported, toggle, stop, clear } = useVoiceInput({
    onCommand: (cmd) => {
      onCommand?.(cmd);
    }
  });

  const handleToggle = () => {
    if (!listening) setShowPreview(true);
    toggle();
  };

  const handleInsert = () => {
    if (transcript) onInsert?.(transcript);
    clear();
    stop();
    setShowPreview(false);
  };

  const handleDiscard = () => {
    clear();
    stop();
    setShowPreview(false);
  };

  if (!supported) return null;

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        title={listening ? 'Stop recording' : 'Start voice input'}
        className={`p-1.5 rounded-sm border transition-all ${
          listening
            ? 'border-rose-700/60 bg-rose-950/30 text-rose-400 animate-pulse'
            : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-400'
        }`}
      >
        {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
      </button>

      {/* Preview panel */}
      {showPreview && (listening || transcript) && (
        <div className="absolute bottom-full right-0 mb-2 w-64 bg-[#0a0d13] border border-slate-800 rounded-sm shadow-xl z-50 p-3">
          {listening && !transcript && (
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-[10px] text-slate-600 uppercase tracking-widest">Listening…</span>
            </div>
          )}
          {transcript ? (
            <>
              <p className="text-xs text-slate-300 leading-relaxed mb-3 min-h-[40px]">{transcript}</p>
              <div className="flex gap-2">
                <button onClick={handleInsert}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-emerald-900/40 text-emerald-400 text-[10px] rounded-sm hover:bg-emerald-950/30 transition-all">
                  <Check className="w-3 h-3" /> Insert
                </button>
                <button onClick={handleDiscard}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-slate-800 text-slate-600 text-[10px] rounded-sm hover:border-slate-700 transition-all">
                  <X className="w-3 h-3" /> Discard
                </button>
              </div>
            </>
          ) : (
            <p className="text-[10px] text-slate-700 italic">{placeholder}</p>
          )}
          {error && <p className="text-[10px] text-rose-600 mt-2">{error}</p>}
        </div>
      )}
    </div>
  );
}