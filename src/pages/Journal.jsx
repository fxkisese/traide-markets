import { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpenText, Plus, Wallet, Search, Pencil, Trash2, X, ArrowUpRight, ArrowDownRight, LayoutList, LayoutGrid, Image as ImageIcon, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, PageHeader, Button, Input, Select, Badge, Empty, Tabs, Stat } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useLivePrices } from '../components/market/useLivePrice';
import JournalOverview from '../components/journal/JournalOverview';
import { useTradeLog } from '../components/journal/TradeLogProvider';
import AccountManager from '../components/journal/AccountManager';
import AIJournalAnalysis from '../components/journal/AIJournalAnalysis';
import { tradeStats } from '../api/aiEngine';
import { cn, fmtKES, fmtDate, fmtNum, usd } from '../lib/utils';
import { GLOBAL_MAP } from '../components/nse/nseData';

const QTONE = { 'A+': 'emerald', A: 'emerald', B: 'blue', C: 'amber', D: 'rose' };

function TradeDetail({ t, account, onClose, onEdit, onDelete }) {
  const dp = GLOBAL_MAP[t.symbol]?.dp ?? 2;
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  // Rendered into <body>: inside the page's animated wrapper, "fixed" would be relative to the page,
  // and the top bar would cover this panel's header (and its Edit / Delete / Close buttons).
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside data-tour="trade-detail" className="relative h-full w-full max-w-xl animate-fadeUp overflow-y-auto border-l border-slate-800 bg-surface shadow-pop">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-800 bg-surface px-5 pb-4" style={{ paddingTop: 'calc(1rem + var(--safe-top, 0px))' }}>
          <span className={cn('grid h-9 w-9 place-items-center rounded-xl border', t.direction === 'Long' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-rose-500/30 bg-rose-500/10 text-rose-400')}>
            {t.direction === 'Long' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
          </span>
          <div>
            <p className="text-[15px] font-semibold text-slate-50">{t.symbol} <span className="text-slate-500">· {t.direction}</span></p>
            <p className="text-2xs text-slate-500">{account?.name} · {fmtDate(t.entry_date, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
          </div>
          <div className="ml-auto flex gap-1">
            <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
            <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Delete"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
            <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="space-y-5 p-5" style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, 0px))' }}>
          <div className="grid grid-cols-3 gap-2">
            {[['P&L', t.pnl != null ? `${usd(t.pnl, { sign: true, dp: 0 })}` : 'Open', t.pnl > 0 ? 'text-emerald-400' : t.pnl < 0 ? 'text-rose-400' : 'text-cyan-300'],
              ['R:R', t.rr_ratio ? `${t.rr_ratio}R` : '—', 'text-slate-50'], ['Quality', t.trade_quality, 'text-slate-50']].map(([l, v, c]) => (
              <div key={l} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3"><p className="label">{l}</p><p className={cn('num mt-1 text-lg font-semibold', c)}>{v}</p></div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 rounded-xl border border-slate-800 p-4 text-xs">
            {[['Entry', fmtNum(t.entry_price, dp)], ['Exit', t.exit_price ? fmtNum(t.exit_price, dp) : '—'], ['Stop', t.stop_loss ? fmtNum(t.stop_loss, dp) : '—'], ['Target', t.take_profit ? fmtNum(t.take_profit, dp) : '—'],
              ['Size', t.quantity], ['Setup', t.setup_type], ['Session', t.session], ['Timeframe', t.timeframe], ['Emotion', t.emotions], ['Checklist', t.checklist_completed ? 'Completed' : 'Skipped']].map(([l, v]) => (
              <div key={l} className="flex justify-between gap-2"><span className="text-slate-500">{l}</span><span className="num text-right text-slate-200">{v}</span></div>
            ))}
          </div>
          {t.reason_for_entry && <div><p className="label mb-1.5">Reason for entry</p><p className="text-[13px] leading-relaxed text-slate-300">{t.reason_for_entry}</p></div>}
          {t.mistakes && <div><p className="label mb-1.5">Mistakes</p><Badge tone="rose">{t.mistakes}</Badge></div>}
          {t.chart_image_url && <img src={t.chart_image_url} alt="Chart" className="rounded-xl border border-slate-800" />}
          <AIJournalAnalysis trade={t} />
        </div>
      </aside>
    </div>,
    document.body,
  );
}

export default function Journal() {
  const [params, setParams] = useSearchParams();
  const { data: trades = [] } = useEntityList('Trade', { sort: '-entry_date' });
  const { data: accounts = [] } = useEntityList('Account');
  const { remove } = useEntityMutations('Trade', { successMsg: { delete: 'Trade deleted' } });
  const { openLog } = useTradeLog();
  const quotes = useLivePrices();
  const [detail, setDetail] = useState(null);
  const [f, setF] = useState({ q: '', status: 'all', asset: 'all', account: 'all', outcome: 'all' });
  // Cards on phones: a 9-column table does not fit a small screen.
  const [view, setView] = useState(() => (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 'cards' : 'table'));
  const [accountsOpen, setAccountsOpen] = useState(false);

  // /Journal?new=1 (command palette, sidebar, checklist) opens the trade form.
  useEffect(() => { if (params.get('new')) { openLog(); params.delete('new'); setParams(params, { replace: true }); } }, [params, setParams, openLog]);

  const accMap = Object.fromEntries(accounts.map((a) => [a.id, a]));
  const rows = useMemo(() => trades.filter((t) =>
    (f.status === 'all' || t.status === f.status) && (f.asset === 'all' || t.asset_type === f.asset) && (f.account === 'all' || t.account_id === f.account) &&
    (f.outcome === 'all' || (f.outcome === 'win' ? t.pnl > 0 : t.pnl <= 0 && t.status === 'closed')) &&
    (!f.q || [t.symbol, t.setup_type, t.reason_for_entry, t.notes, ...(t.tags || [])].join(' ').toLowerCase().includes(f.q.toLowerCase()))
  ), [trades, f]);
  const st = tradeStats(rows);

  const unreal = (t) => {
    const q = quotes[t.symbol];
    if (!q || t.status !== 'open') return null;
    const move = (q.price - t.entry_price) * (t.direction === 'Long' ? 1 : -1);
    const risk = Math.abs(t.entry_price - (t.stop_loss ?? t.entry_price * 0.99));
    return (move / (risk || 1)) * 400;
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={BookOpenText} eyebrow="Execution" title="Trade Journal" subtitle="Every trade, every reason, every lesson. Global markets book." tone="emerald"
        actions={<>
          <Button data-tour="journal-accounts" icon={Wallet} className="whitespace-nowrap" onClick={() => setAccountsOpen(true)}>Accounts{accounts.length ? ` (${accounts.length})` : ''}</Button>
          <Link data-tour="journal-precheck" to="/Checklist"><Button icon={ShieldCheck} className="whitespace-nowrap"><span className="sm:hidden">Check</span><span className="hidden sm:inline">Pre-trade check</span></Button></Link>
          <Button data-tour="journal-log-trade" variant="primary" icon={Plus} className="whitespace-nowrap" onClick={() => openLog()}>Log trade</Button>
        </>} />
      <AccountManager open={accountsOpen} onClose={() => setAccountsOpen(false)} />

      <JournalOverview />

      <h2 className="pt-1 text-sm font-medium text-slate-300">Global markets trades</h2>

      <div data-tour="journal-stats" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Filtered trades" value={rows.length} sub={`${rows.filter((r) => r.status === 'open').length} open`} />
        <Stat label="Net P&L" value={`${usd(st.net, { sign: true, dp: 0 })}`} valueClass={st.net >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
        <Stat label="Win rate" value={`${st.winRate.toFixed(1)}%`} />
        <Stat label="Avg win / loss" value={`${(st.avgWin / (st.avgLoss || 1)).toFixed(2)}`} sub={`${usd(st.avgWin, { dp: 0 })} / ${usd(st.avgLoss, { dp: 0 })}`} />
        <Stat label="Checklist rate" value={`${rows.length ? Math.round((rows.filter((r) => r.checklist_completed).length / rows.length) * 100) : 0}%`} className="col-span-2 lg:col-span-1" />
      </div>

      <Card data-tour="journal-list">
        <div data-tour="journal-filters" className="flex flex-wrap items-center gap-2 border-b border-slate-800/70 p-3">
          <div data-tour="journal-search" className="relative min-w-[200px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <Input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search symbol, setup, notes, tags…" className="h-8 pl-8 text-xs" />
          </div>
          <Select className="h-8 w-auto py-0 text-xs" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} options={[{ value: 'all', label: 'All status' }, 'open', 'closed']} />
          <Select className="h-8 w-auto py-0 text-xs" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })} options={[{ value: 'all', label: 'All outcomes' }, { value: 'win', label: 'Winners' }, { value: 'loss', label: 'Losers' }]} />
          <Select className="h-8 w-auto py-0 text-xs" value={f.asset} onChange={(e) => setF({ ...f, asset: e.target.value })} options={[{ value: 'all', label: 'All assets' }, 'forex', 'indices', 'stocks', 'crypto', 'commodities']} />
          <Select className="h-8 w-auto py-0 text-xs" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} options={[{ value: 'all', label: 'All accounts' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]} />
          <Tabs data-tour="journal-view-toggle" aria-label="Table or card view" size="sm" value={view} onChange={setView} tabs={[{ value: 'table', label: '', icon: LayoutList }, { value: 'cards', label: '', icon: LayoutGrid }]} />
        </div>

        {rows.length === 0 ? (
          <Empty icon={BookOpenText} title="No trades match" body="Adjust filters or log your first trade." action={<Button variant="primary" icon={Plus} onClick={() => openLog()}>Log trade</Button>} />
        ) : view === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs">
              <thead><tr className="label border-b border-slate-800/70 text-left">{['Date', 'Symbol', 'Side', 'Setup', 'Session', 'Entry', 'Exit', 'R:R', 'Quality', 'Emotion', 'P&L'].map((h) => <th key={h} className={cn('px-3 py-2.5 font-semibold', h === 'P&L' && 'text-right')}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((t) => {
                  const u = unreal(t);
                  const dp = GLOBAL_MAP[t.symbol]?.dp ?? 2;
                  return (
                    <tr key={t.id} onClick={() => setDetail(t)} className="cursor-pointer border-b border-slate-800/40 transition hover:bg-slate-800/25">
                      <td className="num px-3 py-2.5 text-slate-500">{fmtDate(t.entry_date)}</td>
                      <td className="px-3 py-2.5"><span className="font-semibold text-slate-100">{t.symbol}</span>{t.chart_image_url && <ImageIcon className="ml-1.5 inline h-3 w-3 text-slate-500" />}</td>
                      <td className="px-3 py-2.5"><Badge tone={t.direction === 'Long' ? 'emerald' : 'rose'}>{t.direction}</Badge></td>
                      <td className="px-3 py-2.5 text-slate-300">{t.setup_type}</td>
                      <td className="px-3 py-2.5 text-slate-400">{t.session}</td>
                      <td className="num px-3 py-2.5 text-slate-300">{fmtNum(t.entry_price, dp)}</td>
                      <td className="num px-3 py-2.5 text-slate-300">{t.exit_price ? fmtNum(t.exit_price, dp) : <Badge tone="cyan" dot="pulse">open</Badge>}</td>
                      <td className="num px-3 py-2.5 text-slate-300">{t.rr_ratio ? `${t.rr_ratio}R` : '—'}</td>
                      <td className="px-3 py-2.5"><Badge tone={QTONE[t.trade_quality]}>{t.trade_quality}</Badge></td>
                      <td className="px-3 py-2.5 text-slate-400">{t.emotions}{t.checklist_completed && <CheckCircle2 className="ml-1.5 inline h-3 w-3 text-emerald-500" />}</td>
                      <td className={cn('num px-3 py-2.5 text-right font-semibold', (t.pnl ?? u) > 0 ? 'text-emerald-400' : (t.pnl ?? u) < 0 ? 'text-rose-400' : 'text-slate-400')}>
                        {t.pnl != null ? `${usd(t.pnl, { sign: true, dp: 0 })}` : u != null ? <span className="opacity-70">~${fmtKES(u, { sign: true, dp: 0 })}</span> : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((t) => (
              <button key={t.id} onClick={() => setDetail(t)} className="card card-hover p-4 text-left">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-50">{t.symbol}</span>
                  <Badge tone={t.direction === 'Long' ? 'emerald' : 'rose'}>{t.direction}</Badge>
                  <Badge tone={QTONE[t.trade_quality]} className="ml-auto">{t.trade_quality}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-slate-400">{t.reason_for_entry}</p>
                <div className="mt-3 flex items-end justify-between">
                  <div className="text-2xs text-slate-500">{t.setup_type}<br />{fmtDate(t.entry_date)} · {t.session}</div>
                  <p className={cn('num text-lg font-semibold', t.pnl > 0 ? 'text-emerald-400' : t.pnl < 0 ? 'text-rose-400' : 'text-cyan-300')}>{t.pnl != null ? `${usd(t.pnl, { sign: true, dp: 0 })}` : 'OPEN'}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {detail && (
        <TradeDetail t={detail} account={accMap[detail.account_id]} onClose={() => setDetail(null)}
          onEdit={() => openLog({ initial: detail, onSaved: () => setDetail(null) })}
          onDelete={() => { if (confirm('Delete this trade? This cannot be undone.')) remove.mutate(detail.id, { onSuccess: () => setDetail(null) }); }} />
      )}
    </div>
  );
}
