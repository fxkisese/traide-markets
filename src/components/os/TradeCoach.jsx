import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { Zap, AlertTriangle, CheckCircle2, TrendingUp, Loader2 } from 'lucide-react';

export default function TradeCoach({ trades, accounts }) {
  const [entry, setEntry] = useState({ symbol: '', entry: '', sl: '', tp: '', setup: '', account_id: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const selectedAccount = accounts.find(a => a.id === entry.account_id) || accounts[0];

  // Compute historical stats for this setup type
  const setupTrades = entry.setup
    ? trades.filter(t => t.setup_type?.toLowerCase().includes(entry.setup.toLowerCase()))
    : [];
  const setupWins = setupTrades.filter(t => (t.pnl || 0) > 0).length;
  const setupWinRate = setupTrades.length > 0 ? Math.round((setupWins / setupTrades.length) * 100) : null;
  const setupAvgRR = setupTrades.length > 0
    ? (setupTrades.reduce((a, t) => a + (t.rr_ratio || 0), 0) / setupTrades.length).toFixed(2)
    : null;

  // Compute RR from inputs
  const rr = entry.entry && entry.sl && entry.tp
    ? Math.abs((parseFloat(entry.tp) - parseFloat(entry.entry)) / (parseFloat(entry.entry) - parseFloat(entry.sl))).toFixed(2)
    : null;

  // Daily drawdown check
  const today = new Date().toDateString();
  const todayPnL = trades
    .filter(t => t.exit_date && new Date(t.exit_date).toDateString() === today)
    .reduce((a, t) => a + (t.pnl || 0), 0);
  const accountSize = selectedAccount?.size || 0;
  const dailyDDLimit = accountSize * (selectedAccount?.daily_drawdown_percent || 5) / 100;
  const remainingDD = dailyDDLimit + todayPnL; // todayPnL is negative if losing

  async function analyzeEntry() {
    if (!entry.symbol || !entry.entry) return;
    setLoading(true);
    setResult(null);
    try {
      const histContext = `User's trade history context:
- Total trades: ${trades.length}
- Setup "${entry.setup}": ${setupTrades.length} trades, ${setupWinRate}% win rate, avg RR ${setupAvgRR}
- Today's realized P&L: $${todayPnL.toFixed(2)}
- Account size: $${accountSize}
- Daily drawdown limit: $${dailyDDLimit.toFixed(2)}, remaining: $${remainingDD.toFixed(2)}
- Account: ${selectedAccount?.name || 'Unknown'}`;

      const res = await InvokeLLM({
        prompt: `You are a professional AI trade coach. Analyze this proposed trade entry and give structured feedback.

Trade details:
- Symbol: ${entry.symbol}
- Entry: ${entry.entry}
- Stop Loss: ${entry.sl}
- Take Profit: ${entry.tp}
- Setup type: ${entry.setup || 'Not specified'}
- Calculated RR: ${rr || 'Cannot calculate'}

${histContext}

Provide a structured trade analysis including:
1. risk_rating: Good / Acceptable / Poor
2. rr_assessment: assessment of the risk/reward ratio
3. compliance_status: Safe / Warning / Danger
4. compliance_note: specific drawdown/sizing note
5. setup_performance: what the user's history shows for this setup
6. suggested_size_pct: recommended position size as % of account (0.5-2.0)
7. key_strengths: array of 2-3 things that look good about this trade
8. key_concerns: array of 2-3 risks or issues
9. final_verdict: one sentence go/no-go recommendation`,
        response_json_schema: {
          type: 'object',
          properties: {
            risk_rating: { type: 'string' },
            rr_assessment: { type: 'string' },
            compliance_status: { type: 'string' },
            compliance_note: { type: 'string' },
            setup_performance: { type: 'string' },
            suggested_size_pct: { type: 'number' },
            key_strengths: { type: 'array', items: { type: 'string' } },
            key_concerns: { type: 'array', items: { type: 'string' } },
            final_verdict: { type: 'string' },
          }
        }
      });
      setResult(res);
    } catch (e) {
      setResult({ error: true });
    }
    setLoading(false);
  }

  const ratingColor = {
    Good: 'text-emerald-400 border-emerald-800/50 bg-emerald-950/20',
    Acceptable: 'text-amber-400 border-amber-800/50 bg-amber-950/20',
    Poor: 'text-rose-400 border-rose-800/50 bg-rose-950/20',
  };
  const statusColor = {
    Safe: 'text-emerald-400',
    Warning: 'text-amber-400',
    Danger: 'text-rose-400',
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Input Form */}
      <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm space-y-4">
        <div className="text-[9px] text-slate-600 uppercase tracking-widest flex items-center gap-2">
          <Zap className="w-3 h-3 text-blue-400" />
          Trade Entry Analyzer
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Symbol</label>
            <input
              value={entry.symbol}
              onChange={e => setEntry(p => ({ ...p, symbol: e.target.value.toUpperCase() }))}
              placeholder="EUR/USD"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-slate-600"
            />
          </div>
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Setup Type</label>
            <input
              value={entry.setup}
              onChange={e => setEntry(p => ({ ...p, setup: e.target.value }))}
              placeholder="Supply Zone, Breakout..."
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-slate-600"
            />
          </div>
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Entry Price</label>
            <input type="number" value={entry.entry} onChange={e => setEntry(p => ({ ...p, entry: e.target.value }))}
              placeholder="1.0850"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-slate-600"
            />
          </div>
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Stop Loss</label>
            <input type="number" value={entry.sl} onChange={e => setEntry(p => ({ ...p, sl: e.target.value }))}
              placeholder="1.0810"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-slate-600"
            />
          </div>
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Take Profit</label>
            <input type="number" value={entry.tp} onChange={e => setEntry(p => ({ ...p, tp: e.target.value }))}
              placeholder="1.0950"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-slate-600"
            />
          </div>
          <div>
            <label className="text-[9px] text-slate-600 uppercase tracking-widest block mb-1">Account</label>
            <select
              value={entry.account_id}
              onChange={e => setEntry(p => ({ ...p, account_id: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-sm text-xs text-white font-mono focus:outline-none focus:border-slate-600"
            >
              <option value="">Select account</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>

        {/* Quick stats from history */}
        {entry.setup && setupTrades.length > 0 && (
          <div className="p-3 bg-slate-900/60 border border-slate-800/60 rounded-sm">
            <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-2">Your History — "{entry.setup}"</div>
            <div className="flex gap-4">
              <div><div className="text-[9px] text-slate-600">Win Rate</div><div className="text-sm font-mono text-emerald-400">{setupWinRate}%</div></div>
              <div><div className="text-[9px] text-slate-600">Avg RR</div><div className="text-sm font-mono text-blue-400">{setupAvgRR}</div></div>
              <div><div className="text-[9px] text-slate-600">Trades</div><div className="text-sm font-mono text-slate-300">{setupTrades.length}</div></div>
            </div>
          </div>
        )}

        {rr && (
          <div className="flex items-center gap-2 px-3 py-2 bg-blue-950/20 border border-blue-800/30 rounded-sm">
            <TrendingUp className="w-3 h-3 text-blue-400" />
            <span className="text-[10px] text-blue-400 font-mono">Calculated R:R = {rr}:1</span>
          </div>
        )}

        {/* Drawdown warning */}
        {remainingDD < accountSize * 0.01 && accountSize > 0 && (
          <div className="flex items-start gap-2 p-3 bg-rose-950/20 border border-rose-800/40 rounded-sm">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
            <div className="text-[10px] text-rose-400 leading-relaxed">
              <strong>Daily limit warning:</strong> You have only ${Math.max(0, remainingDD).toFixed(0)} remaining daily drawdown capacity.
            </div>
          </div>
        )}

        <button
          onClick={analyzeEntry}
          disabled={loading || !entry.symbol}
          className="w-full py-2.5 border border-blue-500/50 text-blue-400 text-xs font-mono uppercase tracking-widest rounded-sm hover:bg-blue-950/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? <><Loader2 className="w-3 h-3 animate-spin" /> Analyzing…</> : 'Analyze Entry →'}
        </button>
      </div>

      {/* Analysis Result */}
      <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-4">AI Analysis Output</div>

        {!result && !loading && (
          <div className="h-full flex items-center justify-center py-12">
            <div className="text-center">
              <Zap className="w-6 h-6 text-slate-800 mx-auto mb-3" />
              <p className="text-xs text-slate-700">Fill in trade details and click Analyze</p>
            </div>
          </div>
        )}

        {loading && (
          <div className="py-12 text-center">
            <Loader2 className="w-5 h-5 text-blue-500 mx-auto mb-3 animate-spin" />
            <p className="text-xs text-slate-600">Analyzing trade parameters...</p>
          </div>
        )}

        {result && !result.error && (
          <div className="space-y-4">
            {/* Rating + Compliance */}
            <div className="flex gap-3">
              <div className={`flex-1 p-3 border rounded-sm ${ratingColor[result.risk_rating] || ratingColor.Acceptable}`}>
                <div className="text-[9px] uppercase tracking-widest opacity-70 mb-1">Risk Rating</div>
                <div className="text-sm font-bold font-mono">{result.risk_rating}</div>
              </div>
              <div className="flex-1 p-3 border border-slate-800 bg-slate-900/40 rounded-sm">
                <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-1">Compliance</div>
                <div className={`text-sm font-bold font-mono ${statusColor[result.compliance_status] || 'text-slate-400'}`}>{result.compliance_status}</div>
              </div>
              <div className="flex-1 p-3 border border-slate-800 bg-slate-900/40 rounded-sm">
                <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-1">Suggested Size</div>
                <div className="text-sm font-bold font-mono text-blue-400">{result.suggested_size_pct}%</div>
              </div>
            </div>

            {/* RR + Compliance notes */}
            <div className="space-y-2">
              {result.rr_assessment && <p className="text-[11px] text-slate-400 leading-relaxed">{result.rr_assessment}</p>}
              {result.compliance_note && (
                <div className="flex items-start gap-1.5 p-2.5 bg-amber-950/15 border border-amber-900/30 rounded-sm">
                  <AlertTriangle className="w-3 h-3 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-[10px] text-amber-600 leading-relaxed">{result.compliance_note}</p>
                </div>
              )}
              {result.setup_performance && <p className="text-[10px] text-slate-500 leading-relaxed font-mono">{result.setup_performance}</p>}
            </div>

            {/* Strengths + Concerns */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[9px] text-emerald-600 uppercase tracking-widest mb-2">Strengths</div>
                {(result.key_strengths || []).map((s, i) => (
                  <div key={i} className="flex items-start gap-1.5 mb-1.5">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <span className="text-[10px] text-slate-400 leading-relaxed">{s}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="text-[9px] text-rose-600 uppercase tracking-widest mb-2">Concerns</div>
                {(result.key_concerns || []).map((c, i) => (
                  <div key={i} className="flex items-start gap-1.5 mb-1.5">
                    <AlertTriangle className="w-3 h-3 text-rose-600 flex-shrink-0 mt-0.5" />
                    <span className="text-[10px] text-slate-400 leading-relaxed">{c}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Final verdict */}
            {result.final_verdict && (
              <div className="p-3 bg-blue-950/20 border border-blue-800/30 rounded-sm">
                <div className="text-[9px] text-blue-400 uppercase tracking-widest mb-1">Verdict</div>
                <p className="text-[11px] text-blue-300 leading-relaxed font-mono">{result.final_verdict}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}