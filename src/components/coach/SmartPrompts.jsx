import React from 'react';
import { detectRevengeTrades } from '../psychology/psychologyEngine';

const BASE_PROMPTS = [
  { label: 'Analyze Performance', prompt: 'Analyze my trading performance. Give me win rate, expectancy, best setup, and what edge I have.', icon: '📊' },
  { label: 'Identify Mistakes', prompt: 'What are my biggest trading mistakes? Rank them by cost in $ and R.', icon: '🔍' },
  { label: 'Risk Analysis', prompt: 'Analyze my risk management. Am I over-risking? Give me a compliance forecast.', icon: '🛡️' },
  { label: 'Get Advice', prompt: 'Give me 1 insight, 1 rule, 1 next action, and 1 thing to stop doing. Be decisive and specific.', icon: '⚡' },
];

const CONTEXTUAL_PROMPTS = {
  losing_streak: [
    { label: 'Why am I losing?', prompt: 'Why am I losing this week? Be specific and reference my actual trades.', icon: '📉' },
    { label: 'Stop immediately', prompt: 'What should I stop doing immediately to prevent further losses?', icon: '🛑' },
    { label: 'Risk check', prompt: 'Is my risk per trade too high right now? Should I reduce it?', icon: '⚠️' },
  ],
  rule_breaks: [
    { label: 'Expensive break?', prompt: 'Show me my most expensive rule break and how much it cost me.', icon: '💸' },
    { label: 'Stop revenge trading', prompt: 'How do I stop revenge trading? Give me a specific protocol.', icon: '🔄' },
    { label: 'Checklist gaps', prompt: 'Am I skipping my pre-trade checklist? What impact is it having?', icon: '📋' },
  ],
  no_data: [
    { label: 'Log faster', prompt: 'Help me log trades faster. What is the minimum I need to track?', icon: '⚡' },
    { label: 'Build checklist', prompt: 'Help me build a pre-trade checklist for my trading style.', icon: '✅' },
    { label: 'First steps', prompt: 'I am new to this. What should I set up first to get the most value from coaching?', icon: '🚀' },
  ],
};

function detectContext(trades, emotionLogs) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length < 3) return 'no_data';
  const recent5 = closed.slice(0, 5);
  const recentLosses = recent5.filter(t => (t.pnl || 0) < 0).length;
  if (recentLosses >= 3) return 'losing_streak';
  const revenge = detectRevengeTrades(trades);
  if (revenge.length > 0) return 'rule_breaks';
  return 'base';
}

export default function SmartPrompts({ trades, emotionLogs, onSelect }) {
  const context = detectContext(trades, emotionLogs);
  const contextualSet = CONTEXTUAL_PROMPTS[context] || [];
  const allPrompts = context === 'base' ? BASE_PROMPTS : [...contextualSet, ...BASE_PROMPTS.slice(0, 2)];

  return (
    <div className="p-5 flex flex-col h-full justify-center items-center">
      <div className="w-8 h-8 bg-blue-600/20 border border-blue-700/40 rounded-sm flex items-center justify-center mb-3">
        <span className="text-sm">⚡</span>
      </div>
      <div className="text-sm font-semibold text-white mb-1">Traide Coach OS</div>
      <div className="text-[10px] text-slate-600 mb-5 text-center max-w-xs">
        {context === 'losing_streak' && '⚠️ Losing streak detected — here are focused prompts'}
        {context === 'rule_breaks' && '🔄 Rule breaks detected — address them now'}
        {context === 'no_data' && 'Start building your data foundation'}
        {context === 'base' && 'Select a workflow or type anything'}
      </div>
      <div className="grid grid-cols-2 gap-2 w-full max-w-md">
        {allPrompts.map((p, i) => (
          <button key={i} onClick={() => onSelect(p.prompt)}
            className="p-3 bg-[#080c12] border border-slate-800/60 rounded-sm text-left hover:border-slate-700/60 hover:bg-slate-800/20 transition-all group">
            <div className="text-base mb-1">{p.icon}</div>
            <div className="text-[10px] font-semibold text-slate-300 group-hover:text-white transition-colors">{p.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}