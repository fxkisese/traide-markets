import { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceArea, BarChart, Bar, Cell, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { Brain, HeartPulse, Flame, Plus, LifeBuoy, Activity, Grid3x3, Wind, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, PageHeader, Button, Badge, Dialog, Field, Select, Textarea, Input, ChartTooltip, Stat, Progress } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { cn, fmtKES, fmtDate, groupBy, sum, avg, todayISO, usd, localDateISO } from '../lib/utils';

const EMO_COLOR = { calm: '#10b981', focused: '#3b82f6', confident: '#06b6d4', excited: '#f59e0b', anxious: '#f97316', fomo: '#f43f5e', revenge: '#e11d48', tired: '#64748b', bored: '#737373' };

function EmotionPnLHeatmap({ trades }) {
  const emos = ['calm', 'focused', 'confident', 'anxious', 'fomo', 'revenge'];
  const sessions = ['Asian', 'London', 'London/NY Overlap', 'New York'];
  const closed = trades.filter((t) => t.status === 'closed');
  const cell = (e, s) => { const v = closed.filter((t) => t.emotions === e && t.session === s); return { n: v.length, net: sum(v, (t) => t.pnl) }; };
  const max = Math.max(1, ...emos.flatMap((e) => sessions.map((s) => Math.abs(cell(e, s).net))));
  return (
    <div className="overflow-x-auto p-4">
      <div className="grid min-w-[520px] gap-1" style={{ gridTemplateColumns: `100px repeat(${sessions.length}, 1fr)` }}>
        <div />
        {sessions.map((s) => <p key={s} className="label pb-1 text-center !text-xxs">{s}</p>)}
        {emos.map((e) => [
          <p key={e} className="flex items-center gap-1.5 text-xs capitalize text-slate-300"><span className="h-2 w-2 rounded-full" style={{ background: EMO_COLOR[e] }} />{e}</p>,
          ...sessions.map((s) => {
            const c = cell(e, s);
            const a = Math.abs(c.net) / max;
            return (
              <div key={e + s} title={`${c.n} trades · $${c.net.toFixed(0)}`} className="grid h-12 place-items-center rounded-md border border-slate-800/50 transition hover:scale-105"
                style={{ background: c.n ? (c.net >= 0 ? `rgba(16,185,129,${0.08 + a * 0.5})` : `rgba(244,63,94,${0.08 + a * 0.5})`) : 'transparent' }}>
                {c.n > 0 && <div className="text-center"><p className="num text-[11px] font-semibold text-slate-50">{c.net >= 0 ? '+' : ''}{fmtKES(c.net, { compact: true, dp: 0 })}</p><p className="text-xxs text-slate-50/50">{c.n}t</p></div>}
              </div>
            );
          }),
        ])}
      </div>
    </div>
  );
}

function RecoveryProtocol() {
  const [done, setDone] = useState({});
  const steps = [
    ['Stop', 'Close the platform. No new orders for at least 30 minutes.'],
    ['Breathe', 'Box breathing: 4s in, 4s hold, 4s out, 4s hold. Repeat 6 times.'],
    ['Name it', 'Log the emotion and its trigger below. Labelling reduces its intensity.'],
    ['Review', 'Was the last trade a rule-break or just variance? Be honest.'],
    ['Reset size', 'Next session: half size until two rule-following trades in a row.'],
  ];
  const n = Object.values(done).filter(Boolean).length;
  return (
    <Card data-tour="psych-recovery">
      <CardHeader label="When on tilt" title="Recovery protocol" icon={LifeBuoy} iconTone="text-emerald-400" actions={<span className="num text-xs text-slate-400">{n}/{steps.length}</span>} />
      <div className="p-4">
        <Progress value={n} max={steps.length} tone="emerald" className="mb-4" />
        <div className="space-y-2">
          {steps.map(([t, d], i) => (
            <button key={t} onClick={() => setDone((x) => ({ ...x, [i]: !x[i] }))} className={cn('flex w-full gap-3 rounded-lg border p-3 text-left transition', done[i] ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-800 hover:border-slate-700')}>
              <span className={cn('num grid h-6 w-6 shrink-0 place-items-center rounded-full text-2xs font-bold', done[i] ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400')}>{done[i] ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}</span>
              <div><p className={cn('text-[13px] font-medium', done[i] ? 'text-emerald-300' : 'text-slate-200')}>{t}</p><p className="text-xs text-slate-500">{d}</p></div>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function Psychology() {
  const { data: logs = [] } = useEntityList('EmotionLog', { sort: 'date' });
  const { data: trades = [] } = useEntityList('Trade', { sort: 'entry_date' });
  const { data: nse = [] } = useEntityList('NSETrade');
  const { create } = useEntityMutations('EmotionLog', { successMsg: { create: 'Emotion logged. Awareness is the first edge.' } });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ date: todayISO(), pre_trade_emotion: 'calm', during_trade_emotion: 'steady', post_trade_emotion: 'neutral', intensity: 5, notes: '', triggers: '' });

  const closed = useMemo(() => trades.filter((t) => t.status === 'closed').sort((a, b) => a.exit_date.localeCompare(b.exit_date)), [trades]);

  // Tilt meter: decays toward calm each trade; losses, loss streaks and emotional entries add pressure.
  const tilt = useMemo(() => {
    let t = 15, streak = 0;
    return closed.map((tr, i) => {
      streak = tr.pnl < 0 ? streak + 1 : 0;
      const impulse = (tr.pnl < 0 ? 18 : 0) + (streak >= 2 ? streak * 7 : 0) + (['fomo', 'revenge', 'anxious'].includes(tr.emotions) ? 12 : 0);
      t = Math.max(0, Math.min(100, t * 0.62 + impulse));
      return { i: i + 1, date: localDateISO(tr.exit_date), tilt: Math.round(t), pnl: tr.pnl };
    });
  }, [closed]);
  const currentTilt = tilt.at(-1)?.tilt ?? 0;

  const revenge = useMemo(() => closed.filter((t, i) => i > 0 && closed[i - 1].pnl < 0 && (new Date(t.entry_date) - new Date(closed[i - 1].exit_date)) < 2 * 36e5 && new Date(t.entry_date) > new Date(closed[i - 1].exit_date)), [closed]);
  const byEmo = Object.entries(groupBy(closed, (t) => t.emotions || 'neutral')).map(([k, v]) => ({ k, net: sum(v, (t) => t.pnl), n: v.length, wr: (v.filter((t) => t.pnl > 0).length / v.length) * 100 })).sort((a, b) => b.net - a.net);
  const intensityAvg = avg(logs, (l) => l.intensity);
  const triggers = Object.entries(groupBy(logs.flatMap((l) => l.triggers || []), (x) => x)).map(([k, v]) => ({ k, n: v.length })).sort((a, b) => b.n - a.n);
  const nseEmo = Object.entries(groupBy(nse.filter((t) => t.status === 'closed'), 'emotion_tag')).map(([k, v]) => ({ k, wr: (v.filter((t) => t.pnl_kes > 0).length / v.length) * 100 }));
  const radar = ['calm', 'confident', 'uncertain', 'fomo', 'fearful'].map((k) => ({ k, wr: nseEmo.find((e) => e.k === k)?.wr ?? 0 }));

  return (
    <div className="space-y-4">
      <PageHeader icon={Brain} eyebrow="Mind" title="Psychology" subtitle="Your edge lives between your ears. Measure it." tone="purple"
        actions={<Button data-tour="psych-log" variant="primary" icon={Plus} onClick={() => setOpen(true)}>Log emotion</Button>} />

      <div data-tour="psych-stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tilt meter" value={`${currentTilt}`} sub={currentTilt > 60 ? 'Elevated: size down' : currentTilt > 35 ? 'Moderate' : 'Composed'} icon={Flame} tone={currentTilt > 60 ? 'rose' : currentTilt > 35 ? 'amber' : 'emerald'} valueClass={currentTilt > 60 ? 'text-rose-400' : currentTilt > 35 ? 'text-amber-400' : 'text-emerald-400'} />
        <Stat label="Avg intensity" value={`${intensityAvg.toFixed(1)}/10`} sub={`${logs.length} check-ins`} icon={HeartPulse} tone="purple" />
        <Stat label="Revenge trades" value={revenge.length} sub={`net ${usd(sum(revenge, (t) => t.pnl), { dp: 0, sign: true })}`} icon={Activity} tone="rose" />
        <Stat label="Best state" value={byEmo[0]?.k ?? '—'} sub={byEmo[0] ? `${usd(byEmo[0].net, { dp: 0, sign: true })} · ${byEmo[0].wr.toFixed(0)}% WR` : ''} icon={Wind} tone="emerald" valueClass="capitalize" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card data-tour="psych-tilt" className="xl:col-span-2">
          <CardHeader label="Behavioural" title="Tilt curve" icon={Flame} iconTone="text-rose-400" actions={<Badge tone={currentTilt > 60 ? 'rose' : 'emerald'}>{currentTilt > 60 ? 'on tilt' : 'in control'}</Badge>} />
          <div className="h-[260px] p-3">
            <ResponsiveContainer>
              <LineChart data={tilt} margin={{ right: 8 }}>
                <CartesianGrid vertical={false} />
                <ReferenceArea y1={60} y2={100} fill="#f43f5e" fillOpacity={0.06} />
                <ReferenceArea y1={35} y2={60} fill="#f59e0b" fillOpacity={0.04} />
                <XAxis dataKey="i" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={30} />
                <Tooltip content={<ChartTooltip labelFormatter={(l) => `Trade #${l}`} />} />
                <Line type="monotone" dataKey="tilt" name="Tilt" stroke="#f472b6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader label="NSE journal" title="Win rate by emotion" icon={Brain} iconTone="text-purple-400" />
          <div className="h-[260px]">
            <ResponsiveContainer>
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="#e5e5e5" />
                <PolarAngleAxis dataKey="k" tick={{ fill: '#737373', fontSize: 11 }} />
                <Radar dataKey="wr" stroke="#a855f7" fill="#a855f7" fillOpacity={0.25} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${v.toFixed(0)}%`} />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card data-tour="psych-heatmap">
          <CardHeader label="Emotion × session" title="P&L heatmap" icon={Grid3x3} />
          <EmotionPnLHeatmap trades={trades} />
        </Card>
        <Card>
          <CardHeader label="Attribution" title="Net P&L by emotion" icon={Activity} />
          <div className="h-[280px] p-3">
            <ResponsiveContainer>
              <BarChart data={byEmo} margin={{ right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="k" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${usd(v, { dp: 0 })}`} />} />
                <Bar dataKey="net" name="Net" radius={[4, 4, 0, 0]}>{byEmo.map((d) => <Cell key={d.k} fill={EMO_COLOR[d.k] || '#64748b'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr_380px]">
        <Card>
          <CardHeader label="Patterns" title="Top triggers" icon={Flame} iconTone="text-amber-400" />
          <div className="space-y-2.5 p-4">
            {triggers.length === 0 && <p className="text-xs text-slate-500">Log triggers to see patterns.</p>}
            {triggers.slice(0, 6).map((t) => (
              <div key={t.k}><div className="mb-1 flex justify-between text-xs"><span className="capitalize text-slate-300">{t.k}</span><span className="num text-slate-500">{t.n}×</span></div><Progress value={t.n} max={triggers[0].n} tone="amber" /></div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader label="Journal" title="Recent check-ins" icon={HeartPulse} iconTone="text-rose-400" />
          <div className="max-h-[340px] divide-y divide-slate-800/50 overflow-y-auto">
            {[...logs].reverse().slice(0, 12).map((l) => (
              <div key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="h-8 w-1 rounded-full" style={{ background: EMO_COLOR[l.pre_trade_emotion] || '#64748b' }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs capitalize text-slate-200">{l.pre_trade_emotion} → {l.during_trade_emotion} → {l.post_trade_emotion}</p>
                  <p className="truncate text-2xs text-slate-500">{fmtDate(l.date)} · {l.notes}</p>
                </div>
                <span className={cn('num text-xs font-semibold', l.intensity >= 7 ? 'text-rose-400' : l.intensity >= 5 ? 'text-amber-400' : 'text-emerald-400')}>{l.intensity}</span>
              </div>
            ))}
          </div>
        </Card>
        <RecoveryProtocol />
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} icon={HeartPulse} title="Emotional check-in" subtitle="Takes 20 seconds. Pays for years."
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button data-tour="psych-form-save" variant="primary" onClick={() => { create.mutate({ ...f, intensity: Number(f.intensity), triggers: f.triggers.split(',').map((x) => x.trim()).filter(Boolean) }, { onSuccess: () => setOpen(false) }); }}>Save check-in</Button></>}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Before"><Select data-tour="psych-form-before" value={f.pre_trade_emotion} onChange={(e) => setF({ ...f, pre_trade_emotion: e.target.value })} options={['calm', 'focused', 'confident', 'excited', 'anxious', 'fomo', 'tired', 'bored']} /></Field>
            <Field label="During"><Select value={f.during_trade_emotion} onChange={(e) => setF({ ...f, during_trade_emotion: e.target.value })} options={['steady', 'patient', 'anxious', 'greedy', 'fearful']} /></Field>
            <Field label="After"><Select value={f.post_trade_emotion} onChange={(e) => setF({ ...f, post_trade_emotion: e.target.value })} options={['satisfied', 'neutral', 'relieved', 'frustrated', 'regretful']} /></Field>
          </div>
          <Field label={`Intensity · ${f.intensity}/10`}>
            <input data-tour="psych-form-intensity" type="range" min="1" max="10" value={f.intensity} onChange={(e) => setF({ ...f, intensity: e.target.value })} className="w-full accent-purple-500" />
          </Field>
          <Field label="Triggers (comma separated)"><Input value={f.triggers} onChange={(e) => setF({ ...f, triggers: e.target.value })} placeholder="previous loss, social media, news" /></Field>
          <Field label="Notes"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="What's going on in your head?" /></Field>
        </div>
      </Dialog>
    </div>
  );
}
