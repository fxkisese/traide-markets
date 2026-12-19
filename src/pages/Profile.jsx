import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { UserCircle2, Dna, Award, Sparkles, Settings, Sun, Moon, Monitor, Palette, Download, Camera, Layers, Lock, Save, RotateCcw, FileJson, FileSpreadsheet, ShieldCheck, Trash2 } from 'lucide-react';
import { Card, CardHeader, Avatar, Badge, Button, Dialog, Field, Input, Select, Textarea, Markdown, Skeleton, Tabs } from '../components/ui';
import { useEntityList, useAI } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { base44, exportAll, resetAll, IS_LOCAL } from '../api/base44Client';
import { LogOut } from 'lucide-react';
import { tradeStats } from '../api/aiEngine';
import { computeCompliance } from '../components/compliance/complianceEngine';
import { useToast } from '../components/ui/toast';
import { DEFAULT_FEE_RATE } from '../components/nse/nseData';
import { cn, fmtKES, groupBy, sum, avg, downloadFile, usd, localDateISO } from '../lib/utils';
import { useTheme } from '../lib/theme';
import GoogleButton, { useGoogleClientId } from '../components/login/GoogleButton';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun, preview: { bg: '#f6f7f8', card: '#ffffff', line: '#171717', muted: '#d4d4d4' } },
  { value: 'dark', label: 'Dark', icon: Moon, preview: { bg: '#121212', card: '#1c1c1c', line: '#f5f5f5', muted: '#404040' } },
  { value: 'system', label: 'System', icon: Monitor, preview: null },
];

function ThemePreview({ p }) {
  const half = (x) => (
    <div className="flex h-full flex-1 flex-col gap-1 p-1.5" style={{ background: x.bg }}>
      <div className="h-1.5 w-1/2 rounded-sm" style={{ background: x.line }} />
      <div className="flex-1 rounded-sm" style={{ background: x.card, border: `1px solid ${x.muted}` }} />
    </div>
  );
  if (p) return <div className="flex h-14 overflow-hidden rounded-md border border-slate-800">{half(p)}</div>;
  return (
    <div className="flex h-14 overflow-hidden rounded-md border border-slate-800">
      {half(THEME_OPTIONS[0].preview)}
      {half(THEME_OPTIONS[1].preview)}
    </div>
  );
}

function AppearanceSettings() {
  const [theme, setTheme] = useTheme();
  return (
    <Card data-tour="settings-appearance">
      <CardHeader title="Appearance" label="Theme for this browser" icon={Palette} />
      <div className="p-4">
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map(({ value, label, icon: Icon, preview }) => {
            const active = theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(value)}
                className={cn(
                  'rounded-lg border p-2 text-left transition-colors',
                  active ? 'border-primary ring-1 ring-primary' : 'border-slate-800 hover:border-slate-600',
                )}
              >
                <ThemePreview p={preview} />
                <span className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-slate-100">
                  <Icon className="h-3.5 w-3.5 text-slate-400" />{label}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {theme === 'system' ? 'Follows your device setting and switches automatically.' : 'Saved in this browser. Changes apply straight away.'}
        </p>
      </div>
    </Card>
  );
}

function ResetToDemo({ user }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const question = IS_LOCAL
    ? 'Reset ALL data in this browser and reload fresh demo data? Export first if you want to keep anything.'
    : 'Replace YOUR journal data (trades, accounts, notes, watchlist, learning progress…) with demo data? Other people\'s data and your community posts are not touched. Export first if you want to keep anything.';
  const run = async () => {
    if (!confirm(question)) return;
    setBusy(true);
    try {
      await resetAll(user);
      window.location.reload();
    } catch (e) {
      setBusy(false);
      toast({ title: 'Reset failed', description: e.message, tone: 'rose' });
    }
  };
  return <Button variant="danger" className="w-full" icon={RotateCcw} disabled={busy} onClick={run}>{busy ? 'Resetting…' : 'Reset to demo data'}</Button>;
}

/** "Delete my account": required by the App Store and Google Play for apps with sign-up. */
function DeleteAccount() {
  const { user } = useAuth();
  const googleId = useGoogleClientId();
  // Accounts created with Google have no password: they confirm with a fresh Google sign-in instead.
  const viaGoogle = user?.has_password === false;
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => { if (busy) return; setOpen(false); setPassword(''); setTyped(''); setError(''); };
  const confirmed = typed.trim().toUpperCase() === 'DELETE';
  const ready = !viaGoogle && password && confirmed && !busy;
  const run = async (e, googleCredential) => {
    e?.preventDefault();
    if (googleCredential ? !confirmed || busy : !ready) {
      if (googleCredential) setError('Type DELETE first, then confirm with Google.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await base44.auth.deleteAccount(googleCredential ? undefined : password, { googleCredential });
    } catch (err) {
      setBusy(false);
      setError(err.message);
    }
  };
  return (
    <>
      <Button variant="danger" className="w-full" icon={Trash2} onClick={() => setOpen(true)}>Delete my account</Button>
      <Dialog open={open} onClose={close} icon={Trash2} title="Delete your account?"
        subtitle="This cannot be undone."
        footer={<><Button variant="ghost" onClick={close} disabled={busy}>Cancel</Button>{!viaGoogle && <Button variant="danger" onClick={run} disabled={!ready}>{busy ? 'Deleting…' : 'Delete forever'}</Button>}</>}>
        <form className="space-y-4" onSubmit={run}>
          <p className="text-sm text-slate-300">
            Your account and everything in it are removed right away: trades, accounts, notes, watchlists, learning progress, settings,
            and your community posts, comments and likes. Download an export first if you want a copy.
          </p>
          {!viaGoogle && <Field label="Your password"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>}
          <Field label="Type DELETE to confirm"><Input value={typed} autoCapitalize="characters" autoCorrect="off" onChange={(e) => setTyped(e.target.value)} /></Field>
          {viaGoogle && (googleId ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-400">Then confirm it is you with the Google account you sign in with. Your account is deleted as soon as you do.</p>
              {busy ? <p className="text-sm text-slate-300">Deleting…</p> : <GoogleButton clientId={googleId} text="continue_with" onCredential={(c) => run(null, c)} onError={setError} />}
            </div>
          ) : (
            <p className="text-sm text-amber-500">This account signs in with Google, which is not available here. Open Traide Markets in a web browser to delete it.</p>
          ))}
          {error && <p className="text-sm text-rose-500">{error}</p>}
        </form>
      </Dialog>
    </>
  );
}

function ExportMyData() {
  const toast = useToast();
  const json = async () => { downloadFile(`traide-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll(), null, 2)); toast({ title: 'Export downloaded', tone: 'emerald' }); };
  const csv = async () => {
    const rows = await base44.entities.NSETrade.list('trade_date');
    const cols = ['trade_date', 'ticker', 'action', 'quantity', 'price_kes', 'total_value_kes', 'brokerage_fee_kes', 'status', 'exit_price_kes', 'pnl_kes', 'emotion_tag', 'reasoning'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    downloadFile('traide-nse-trades.csv', [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n'), 'text/csv');
  };
  return (
    <Card data-tour="settings-export">
      <CardHeader label="Your data" title="Export" icon={Download} />
      <div className="space-y-2 p-4">
        <Button className="w-full justify-start" icon={FileJson} onClick={json}>Full account export (JSON)</Button>
        <Button className="w-full justify-start" icon={FileSpreadsheet} onClick={csv}>NSE trades (CSV)</Button>
        <p className="flex items-center gap-1.5 pt-1 text-2xs text-slate-500"><ShieldCheck className="h-3 w-3" />{IS_LOCAL ? 'Your data is stored locally in this browser. Exports never leave your device.' : 'Exports download straight to this device.'}</p>
      </div>
    </Card>
  );
}

export default function Profile() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const { data: trades = [] } = useEntityList('Trade');
  const { data: nse = [] } = useEntityList('NSETrade');
  const { data: emotions = [] } = useEntityList('EmotionLog');
  const { data: progress = [] } = useEntityList('LearningProgress');
  const { data: notes = [] } = useEntityList('Note');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'settings' ? 'settings' : 'dossier';
  const setTab = (t) => setParams(t === 'dossier' ? {} : { tab: t }, { replace: true });
  const [form, setForm] = useState({});
  useEffect(() => { if (user) setForm(user); }, [user]);
  const save = useMutation({ mutationFn: (d) => base44.auth.updateMe(d), onSuccess: () => toast({ title: 'Profile saved', tone: 'emerald' }) });

  const st = tradeStats(trades);
  const comp = computeCompliance({ trades, nseTrades: nse, user });
  const { data: insight } = useAI('personal_insight', { trades: nse, genericTrades: trades, emotions, user }, { key: [trades.length, nse.length], enabled: !!user });

  const dna = useMemo(() => {
    const closed = trades.filter((t) => t.status === 'closed');
    const emoCalm = closed.length ? closed.filter((t) => ['calm', 'focused', 'confident'].includes(t.emotions)).length / closed.length : 0;
    const rrAvg = avg(trades.filter((t) => t.rr_ratio), (t) => t.rr_ratio);
    const perDay = Object.values(groupBy(trades, (t) => (t.entry_date && localDateISO(t.entry_date)))).map((v) => v.length);
    return [
      { k: 'Discipline', v: comp.score },
      { k: 'Risk control', v: Math.round(comp.rules.find((r) => r.id === 'risk')?.adherence * 100 || 0) },
      { k: 'Emotional ctrl', v: Math.round(emoCalm * 100) },
      { k: 'Win quality', v: Math.round(Math.min(100, st.profitFactor * 40)) },
      { k: 'Patience', v: Math.round(Math.max(0, 100 - (avg(perDay) - 1) * 30)) },
      { k: 'R:R focus', v: Math.round(Math.min(100, rrAvg * 38)) },
    ];
  }, [trades, comp, st]);

  const bySetup = Object.entries(groupBy(trades.filter((t) => t.status === 'closed'), 'setup_type')).map(([k, v]) => ({ k, n: v.length, net: sum(v, (t) => t.pnl), wr: (v.filter((t) => t.pnl > 0).length / v.length) * 100 })).sort((a, b) => b.net - a.net);
  const achievements = [
    ['First blood', 'Log your first trade', trades.length + nse.length > 0, '🎯'],
    ['Centurion', 'Log 50+ trades', trades.length + nse.length >= 50, '💯'],
    ['Disciplined', 'Compliance score ≥ 75', comp.score >= 75, '🛡️'],
    ['Profitable', 'Positive net P&L', st.net > 0, '📈'],
    ['Edge finder', 'Profit factor ≥ 1.5', st.profitFactor >= 1.5, '🔍'],
    ['Self-aware', '25+ emotion check-ins', emotions.length >= 25, '🧠'],
    ['Scholar', 'Complete 5 lessons', progress.length >= 5, '🎓'],
    ['Librarian', 'Write 5 notes', notes.length >= 5, '📚'],
    ['NSE native', '20+ NSE trades', nse.length >= 20, '🇰🇪'],
    ['Iron hands', '10 consecutive checklist trades', trades.slice(0, 10).every((t) => t.checklist_completed), '⚙️'],
  ];
  const unlocked = achievements.filter((a) => a[2]).length;
  const uploadAvatar = async (file) => {
    try { const { file_url } = await base44.integrations.Core.UploadFile({ file }); save.mutate({ profile_picture: file_url }); }
    catch (e) { toast({ title: 'Upload failed', description: e.message, tone: 'rose' }); }
  };
  const set = (k, num) => (e) => setForm({ ...form, [k]: num ? Number(e.target.value) : e.target.value });

  return (
    <div className="space-y-4">
      {/* Identity header */}
      <Card data-tour="profile-header" className="overflow-hidden">
        <div className="relative h-32 bg-slate-900 border-b border-slate-800">
          <div className="grid-bg absolute inset-0 opacity-50" />
        </div>
        <div className="relative px-5 pb-5">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
            <label className="group relative w-fit cursor-pointer">
              <Avatar name={user?.full_name} src={user?.profile_picture} size={96} gradient="from-emerald-500 to-blue-600" className="ring-4 ring-surface" />
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/60 opacity-0 transition group-hover:opacity-100"><Camera className="h-5 w-5 text-slate-50" /></span>
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && uploadAvatar(e.target.files[0])} />
            </label>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold text-slate-50">{user?.full_name}</h1>{isAdmin && <Badge tone="amber">admin</Badge>}{insight && <Badge tone="purple"><Sparkles className="h-2.5 w-2.5" />{insight.archetype}</Badge>}</div>
              <p className="text-sm text-slate-500">@{user?.username} · {user?.trading_style} trader · {user?.experience}</p>
              <p className="mt-1.5 max-w-2xl text-[13px] text-slate-300">{user?.bio}</p>
            </div>
            <div className="grid grid-cols-4 gap-4 text-center">
              {[['Trades', trades.length + nse.length], ['Win rate', `${st.winRate.toFixed(0)}%`], ['Discipline', comp.score], ['Badges', `${unlocked}/${achievements.length}`]].map(([l, v]) => <div key={l}><p className="num text-lg font-bold text-slate-50">{v}</p><p className="label !text-xxs">{l}</p></div>)}
            </div>
          </div>
        </div>
      </Card>

      <Tabs data-tour="profile-tabs" value={tab} onChange={setTab} tabs={[{ value: 'dossier', label: 'Dossier', icon: UserCircle2 }, { value: 'settings', label: 'Settings', icon: Settings }]} />

      {tab === 'dossier' && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card data-tour="profile-insight" className="xl:col-span-2">
            <CardHeader label="AI personal insight" title="Who you are as a trader" icon={Sparkles} iconTone="text-purple-400" />
            <div className="p-4">
              {!insight ? <div className="space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div> : (
                <>
                  <Markdown text={insight.summary} />
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[.04] p-3"><p className="label mb-2 !text-emerald-400/80">Strengths</p>{insight.strengths.map((s) => <p key={s} className="text-xs text-slate-300">✓ {s}</p>)}</div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/[.04] p-3"><p className="label mb-2 !text-amber-400/80">Growth areas</p>{insight.growth.map((s) => <p key={s} className="text-xs text-slate-300">→ {s}</p>)}</div>
                  </div>
                </>
              )}
            </div>
          </Card>
          <Card data-tour="profile-dna">
            <CardHeader label="Behavioural fingerprint" title="Trading DNA" icon={Dna} iconTone="text-cyan-400" />
            <div className="h-[260px]">
              <ResponsiveContainer>
                <RadarChart data={dna} outerRadius="70%">
                  <PolarGrid stroke="#e5e5e5" />
                  <PolarAngleAxis dataKey="k" tick={{ fill: '#737373', fontSize: 10 }} />
                  <Radar dataKey="v" stroke="#10b981" fill="url(#dnaG)" fillOpacity={0.5} strokeWidth={2} />
                  <defs><linearGradient id="dnaG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#10b981" /><stop offset="100%" stopColor="#3b82f6" /></linearGradient></defs>
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card data-tour="profile-badges" className="xl:col-span-2">
            <CardHeader label="Achievements" title={`${unlocked} of ${achievements.length} unlocked`} icon={Award} iconTone="text-amber-400" />
            <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-5">
              {achievements.map(([t, d, ok, e]) => (
                <div key={t} className={cn('relative rounded-xl border p-3 text-center transition', ok ? 'border-amber-500/25 bg-amber-500/5' : 'border-slate-800 opacity-50 grayscale')}>
                  <p className="text-2xl">{e}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-100">{t}</p>
                  <p className="text-2xs text-slate-500">{d}</p>
                  {!ok && <Lock className="absolute right-2 top-2 h-3 w-3 text-slate-600" />}
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader label="Strategy portfolio" title="Setups you trade" icon={Layers} />
            <div className="divide-y divide-slate-800/50">
              {bySetup.map((s) => (
                <div key={s.k} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <div className="flex-1"><p className="text-slate-200">{s.k}</p><p className="text-2xs text-slate-500">{s.n} trades · {s.wr.toFixed(0)}% WR</p></div>
                  <span className={cn('num font-semibold', s.net >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{usd(s.net, { sign: true, dp: 0 })}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <Card data-tour="settings-profile">
            <CardHeader label="Profile" title="Trader settings" icon={Settings} actions={<Button data-tour="settings-save" size="sm" variant="primary" icon={Save} loading={save.isPending} onClick={() => save.mutate(form)}>Save</Button>} />
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <Field label="Full name"><Input value={form.full_name ?? ''} onChange={set('full_name')} /></Field>
              <Field label="Username"><Input value={form.username ?? ''} onChange={set('username')} /></Field>
              <Field label="Bio" className="sm:col-span-2"><Textarea value={form.bio ?? ''} onChange={set('bio')} /></Field>
              <Field label="Trading style"><Select value={form.trading_style} onChange={set('trading_style')} options={['Scalp', 'Day Trade', 'Swing', 'Position', 'Investor']} /></Field>
              <Field label="Experience"><Select value={form.experience} onChange={set('experience')} options={['Beginner', 'Intermediate', 'Advanced', 'Professional']} /></Field>
              <Field label="Primary markets (comma separated)"><Input value={(form.primary_markets || []).join(', ')} onChange={(e) => setForm({ ...form, primary_markets: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
              <Field label="Preferred holding period"><Input value={form.preferred_duration ?? ''} onChange={set('preferred_duration')} /></Field>
              <Field label="NSE capital (KES)" hint="Used for position sizing and concentration checks"><Input type="number" value={form.account_balance_kes ?? ''} onChange={set('account_balance_kes', true)} /></Field>
              <Field label="NSE fee rate per side" hint={`Default ${(DEFAULT_FEE_RATE * 100).toFixed(2)}%. Check your broker's schedule.`}><Input type="number" step="0.0005" value={form.fee_rate ?? DEFAULT_FEE_RATE} onChange={set('fee_rate', true)} /></Field>
              <Field label="Max risk per trade (%)"><Input data-tour="settings-risk" type="number" step="0.25" value={form.max_risk_per_trade ?? ''} onChange={set('max_risk_per_trade', true)} /></Field>
              <Field label="Target R:R"><Input type="number" step="0.1" value={form.target_rr ?? ''} onChange={set('target_rr', true)} /></Field>
              <Field label="Max daily loss"><Input type="number" value={form.max_daily_loss ?? ''} onChange={set('max_daily_loss', true)} /></Field>
              <Field label="Max weekly loss"><Input type="number" value={form.max_weekly_loss ?? ''} onChange={set('max_weekly_loss', true)} /></Field>
            </div>
          </Card>
          <div className="space-y-4">
            <AppearanceSettings />
            <ExportMyData />
            {IS_LOCAL ? (
              <Card data-tour="settings-account">
                <CardHeader label="Local mode" title="Workspace" icon={Lock} />
                <div className="space-y-3 p-4">
                  <Field label="Role (local testing)" hint="Admins see Moderation and Strategy Engine.">
                    <Select value={user?.role} onChange={(e) => save.mutate({ role: e.target.value })} options={['admin', 'user']} />
                  </Field>
                  <ResetToDemo user={user} />
                </div>
              </Card>
            ) : (
              <Card data-tour="settings-account">
                <CardHeader label="Account" title={user?.email} icon={Lock} />
                <div className="space-y-3 p-4">
                  <Button className="w-full" icon={LogOut} onClick={() => base44.auth.logout()}>Sign out</Button>
                  <ResetToDemo user={user} />
                  <DeleteAccount />
                  <a href="/privacy" className="block pt-1 text-center text-2xs text-slate-500 underline-offset-2 hover:underline">Privacy policy</a>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
