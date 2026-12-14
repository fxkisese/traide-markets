import { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, Lightbulb, RefreshCw } from 'lucide-react';
import { Badge, Button, ScoreRing, Skeleton } from '../ui';
import { firstSentence } from '../../api/aiEngine';

/** Reviews a global-journal trade: process quality first, outcome second. */
export function reviewTrade(t) {
  let score = 60;
  const good = [], bad = [];
  const rr = t.stop_loss && t.take_profit ? Math.abs(t.take_profit - t.entry_price) / Math.abs(t.entry_price - t.stop_loss || 1) : null;
  if (rr != null) {
    if (rr >= 2) { score += 12; good.push(`Planned for ${rr.toFixed(1)}R. Asymmetric reward.`); }
    else if (rr < 1.2) { score -= 10; bad.push(`Only ${rr.toFixed(1)}R planned. You need a very high win rate to profit.`); }
  } else { score -= 12; bad.push('No stop loss or target recorded. Undefined risk.'); }
  if (t.checklist_completed) { score += 10; good.push('Checklist completed before entry.'); } else { score -= 8; bad.push('Entered without completing the checklist.'); }
  if (['fomo', 'revenge'].includes(t.emotions)) { score -= 15; bad.push(`Emotion tagged "${t.emotions}". This state has negative expectancy for most traders.`); }
  if (['calm', 'focused', 'confident'].includes(t.emotions)) { score += 6; good.push(`Entered in a ${t.emotions} state.`); }
  if ((t.reason_for_entry || '').length > 40) { score += 6; good.push('Clear written rationale.'); } else bad.push('Thin rationale. Write what you saw and why.');
  if (t.mistakes) { score -= 6; bad.push(`Self-identified mistake: ${t.mistakes}.`); }
  if (t.session === 'Asian' && t.asset_type === 'forex') bad.push('Asian session is typically low-volatility for majors. Was there a catalyst?');
  if (t.status === 'closed') {
    if (t.pnl > 0 && score < 60) bad.push('Profitable, but process was weak. Don\'t let a good outcome reinforce a bad habit.');
    if (t.pnl < 0 && score >= 70) good.push('A loss on a good process is just a cost of business. Nothing to fix here.');
  }
  score = Math.max(5, Math.min(99, score));
  const tip = bad[0] ? `Next time: ${firstSentence(bad[0])}.` :'Repeat this exact process. This is what your A-game looks like.';
  return { score, good, bad, tip, grade: score >= 85 ? 'A+' : score >= 75 ? 'A' : score >= 62 ? 'B' : score >= 50 ? 'C' : 'D' };
}

export default function AIJournalAnalysis({ trade }) {
  const [res, setRes] = useState(null);
  const run = () => { setRes(null); setTimeout(() => setRes(reviewTrade(trade)), 700); };
  useEffect(run, [trade.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-purple-400" />
        <p className="text-[13px] font-semibold text-slate-50">AI trade review</p>
        <Badge tone="purple" className="ml-1">process-first</Badge>
        <Button size="xs" variant="ghost" className="ml-auto" onClick={run} icon={RefreshCw}>Re-run</Button>
      </div>
      {!res ? (
        <div className="flex gap-4"><Skeleton className="h-24 w-24 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-3/5" /></div></div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row">
          <ScoreRing value={res.score} size={96} stroke={7} label="Process" sublabel={res.grade} />
          <div className="flex-1 space-y-2 text-xs">
            {res.good.map((g, i) => <p key={`g${i}`} className="flex gap-2 text-slate-300"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />{g}</p>)}
            {res.bad.map((b, i) => <p key={`b${i}`} className="flex gap-2 text-slate-300"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />{b}</p>)}
            <p className="flex gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 p-2 text-blue-200"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />{res.tip}</p>
          </div>
        </div>
      )}
    </div>
  );
}
