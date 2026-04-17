import React from 'react';
import { CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';

const CONFIDENCE_ICON = {
  high: CheckCircle2,
  medium: AlertTriangle,
  low: HelpCircle,
};

const CONFIDENCE_COLOR = {
  high: 'text-emerald-400',
  medium: 'text-amber-400',
  low: 'text-rose-400',
};

export default function DetectedValuesPanel({ analysis, onApply }) {
  if (!analysis) return null;

  const fields = [
    { label: 'Symbol', value: analysis.symbol, confidence: analysis.confidence?.symbol },
    { label: 'Direction', value: analysis.direction, confidence: analysis.confidence?.direction },
    { label: 'Entry Price', value: analysis.entry_price, confidence: analysis.confidence?.prices },
    { label: 'Stop Loss', value: analysis.stop_loss, confidence: analysis.confidence?.prices },
    { label: 'Take Profit', value: analysis.take_profit, confidence: analysis.confidence?.prices },
    { label: 'Timeframe', value: analysis.timeframe, confidence: 'medium' },
    { label: 'Setup Type', value: analysis.setup_type, confidence: 'medium' },
    { label: 'Platform', value: analysis.platform, confidence: 'low' },
  ].filter(f => f.value);

  return (
    <div className="p-4 bg-blue-950/10 border border-blue-800/30 rounded-sm space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-blue-400 uppercase tracking-widest">Detected Values</span>
        <span className="text-[8px] text-slate-600">Review and confirm before saving</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {fields.map(field => {
          const Icon = CONFIDENCE_ICON[field.confidence] || HelpCircle;
          const color = CONFIDENCE_COLOR[field.confidence] || 'text-slate-500';
          return (
            <div key={field.label} className="flex items-center gap-2 p-2 bg-slate-900/40 border border-slate-800/40 rounded-sm">
              <Icon className={`w-3 h-3 flex-shrink-0 ${color}`} />
              <div className="flex-1 min-w-0">
                <div className="text-[8px] text-slate-600">{field.label}</div>
                <div className="text-[11px] text-slate-300 font-mono truncate">{field.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      {analysis.notes && (
        <div className="p-2 bg-slate-900/40 border border-slate-800/40 rounded-sm">
          <div className="text-[8px] text-slate-600 mb-1">AI Notes</div>
          <div className="text-[10px] text-slate-400 leading-relaxed">{analysis.notes}</div>
        </div>
      )}

      <div className="flex items-center gap-2 text-[9px] text-amber-400 bg-amber-950/20 border border-amber-800/30 px-3 py-1.5 rounded-sm">
        <AlertTriangle className="w-3 h-3 flex-shrink-0" />
        <span>Please verify all values before saving. Low-confidence fields should be confirmed manually.</span>
      </div>

      <button onClick={() => onApply?.(analysis)}
        className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-[10px] rounded-sm transition-all">
        Apply to Trade Form
      </button>
    </div>
  );
}