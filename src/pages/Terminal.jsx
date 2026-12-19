import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MonitorDot, ArrowUpDown, Radio, Globe2, Grid3x3, Search, LineChart } from 'lucide-react';
import { Card, CardHeader, PageHeader, Sparkline, Badge, Tabs, Input, FlashNumber, Delta } from '../components/ui';
import { useLivePrices, useIndices } from '../components/market/useLivePrice';
import { priceStore } from '../components/market/priceEngine';
import AdvancedPriceChart from '../components/market/AdvancedPriceChart';
import LivePriceDisplay from '../components/market/LivePriceDisplay';
import { NSE_STOCKS, GLOBAL_SYMBOLS, SECTORS, SECTOR_COLORS, STOCK_MAP, EAT_TIME } from '../components/nse/nseData';
import { cn, fmtNum, fmtPct, fmtKES } from '../lib/utils';

const COLS = [
  ['ticker', 'Symbol'], ['price', 'Last'], ['change', 'Chg'], ['changePct', 'Chg %'], ['high', 'High'], ['low', 'Low'], ['volume', 'Volume'], ['spark', 'Trend'],
];

function useWire() {
  const [items, setItems] = useState(() => [
    { id: 1, t: new Date(), tone: 'blue', tag: 'SYSTEM', text: 'Simulated NSE feed connected. Streaming 22 equities and 11 global instruments.' },
  ]);
  const last = useRef({});
  useEffect(() => priceStore.subscribe(() => {
    const qs = priceStore.getQuotes();
    const events = [];
    for (const s of NSE_STOCKS) {
      const q = qs[s.ticker];
      const prev = last.current[s.ticker];
      if (prev != null) {
        if (prev < 1 && q.changePct >= 1) events.push({ tone: 'emerald', tag: 'MOVER', text: `${s.ticker} breaks +1% on the session, now ${q.price.toFixed(2)} (${fmtPct(q.changePct)})` });
        if (prev > -1 && q.changePct <= -1) events.push({ tone: 'rose', tag: 'MOVER', text: `${s.ticker} slips below −1%, trading ${q.price.toFixed(2)} (${fmtPct(q.changePct)})` });
        if (q.price >= q.high && q.dir > 0 && Math.random() < 0.08) events.push({ tone: 'amber', tag: 'HIGH', text: `${s.ticker} prints a new session high at ${q.price.toFixed(2)}` });
      }
      last.current[s.ticker] = q.changePct;
    }
    if (Math.random() < 0.05) {
      const s = NSE_STOCKS[Math.floor(Math.random() * 8)];
      events.push({ tone: 'purple', tag: 'BLOCK', text: `Block trade: ${(Math.random() * 900 + 100).toFixed(0)}K shares of ${s.ticker} crossed near ${qs[s.ticker].price.toFixed(2)}` });
    }
    if (events.length) setItems((it) => [...events.slice(0, 2).map((e) => ({ ...e, id: Math.random(), t: new Date() })), ...it].slice(0, 40));
  }), []);
  return items;
}

function Heatmap({ quotes, onPick }) {
  const cap = (s) => s.shares * s.price;
  const groups = SECTORS.map((sec) => ({ sec, stocks: NSE_STOCKS.filter((s) => s.sector === sec).sort((a, b) => cap(b) - cap(a)) }))
    .sort((a, b) => b.stocks.reduce((x, s) => x + cap(s), 0) - a.stocks.reduce((x, s) => x + cap(s), 0));
  const color = (p) => {
    const a = Math.min(1, Math.abs(p) / 2.5);
    return p >= 0 ? `rgba(16,185,129,${0.12 + a * 0.55})` : `rgba(244,63,94,${0.12 + a * 0.55})`;
  };
  return (
    <div className="grid grid-cols-2 gap-1.5 p-3 sm:grid-cols-4">
      {groups.map((g) => (
        <div key={g.sec} className={cn('rounded-lg border border-slate-800/80 p-1.5', g.stocks.length > 4 && 'col-span-2')}>
          <p className="mb-1 flex items-center gap-1.5 px-0.5 text-xxs font-semibold uppercase tracking-wider text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: SECTOR_COLORS[g.sec] }} />{g.sec}
          </p>
          <div className="flex flex-wrap gap-1">
            {g.stocks.map((s) => {
              const q = quotes[s.ticker];
              return (
                <button key={s.ticker} onClick={() => onPick(s.ticker)} className="min-w-[56px] flex-1 rounded-md px-1.5 py-2 text-center transition hover:ring-1 hover:ring-slate-200/30" style={{ background: color(q.changePct) }}>
                  <p className="text-[11px] font-bold text-slate-50">{s.ticker}</p>
                  <p className="num text-xxs text-slate-50/80">{fmtPct(q.changePct, 1)}</p>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Terminal() {
  const quotes = useLivePrices();
  const idx = useIndices();
  const wire = useWire();
  const [sort, setSort] = useState({ k: 'changePct', d: -1 });
  const [sector, setSector] = useState('All');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('SCOM');
  const [view, setView] = useState('grid');

  const rows = useMemo(() => NSE_STOCKS
    .filter((s) => sector === 'All' || s.sector === sector)
    .filter((s) => !q || s.ticker.toLowerCase().includes(q.toLowerCase()) || s.name.toLowerCase().includes(q.toLowerCase()))
    .map((s) => quotes[s.ticker])
    .sort((a, b) => (sort.k === 'ticker' ? a.ticker.localeCompare(b.ticker) * sort.d : ((a[sort.k] ?? 0) - (b[sort.k] ?? 0)) * sort.d)), [quotes, sort, sector, q]);

  const adv = NSE_STOCKS.filter((s) => quotes[s.ticker].changePct > 0).length;
  const turnover = NSE_STOCKS.reduce((a, s) => a + quotes[s.ticker].volume * quotes[s.ticker].price, 0);
  const selQ = quotes[sel];
  const selS = STOCK_MAP[sel];

  return (
    <div className="space-y-4">
      <PageHeader icon={MonitorDot} eyebrow="Live market" title="Terminal" subtitle="Nairobi Securities Exchange: real-time grid, heatmap and wire" tone="blue"
        actions={<Badge tone="emerald" dot="pulse">Streaming · 2s</Badge>} />

      <div data-tour="terminal-indices" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {['NASI', 'NSE20', 'NSE25'].map((k) => idx[k] && (
          <Card key={k} className="p-3">
            <div className="flex items-center justify-between"><p className="label">{k}</p><Delta value={idx[k].changePct} className="text-2xs" /></div>
            <div className="mt-1.5 flex items-end justify-between">
              <FlashNumber value={idx[k].price} dir={idx[k].dir} className="num text-lg font-semibold text-slate-50">{fmtNum(idx[k].price)}</FlashNumber>
              <Sparkline data={idx[k].spark} width={64} height={22} />
            </div>
          </Card>
        ))}
        <Card className="p-3">
          <p className="label">Breadth</p>
          <p className="num mt-1.5 text-lg font-semibold"><span className="text-emerald-400">{adv}</span><span className="text-slate-600"> / </span><span className="text-rose-400">{NSE_STOCKS.length - adv}</span></p>
          <div className="mt-1 flex h-1 overflow-hidden rounded-full"><div className="bg-emerald-500" style={{ width: `${(adv / NSE_STOCKS.length) * 100}%` }} /><div className="flex-1 bg-rose-500" /></div>
        </Card>
        <Card className="p-3"><p className="label">Turnover</p><p className="num mt-1.5 text-lg font-semibold text-slate-50">KES {fmtKES(turnover, { compact: true })}</p><p className="text-2xs text-slate-500">session est.</p></Card>
        <Card className="p-3"><p className="label">Market cap</p><p className="num mt-1.5 text-lg font-semibold text-slate-50">KES {fmtKES(idx.MCAP?.price, { compact: true })}</p><Delta value={idx.MCAP?.changePct} className="text-2xs" /></Card>
      </div>

      <div className="grid gap-4 2xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-4">
          <Card data-tour="terminal-grid">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/70 px-4 py-3">
              <Tabs data-tour="terminal-view-toggle" size="sm" value={view} onChange={setView} tabs={[{ value: 'grid', label: 'Grid', icon: ArrowUpDown }, { value: 'heat', label: 'Heatmap', icon: Grid3x3 }]} />
              <div className="relative ml-auto w-full sm:w-56">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter symbol…" className="h-8 pl-8 text-xs" />
              </div>
            </div>
            {view === 'grid' ? (
              <>
                <div className="flex gap-1 overflow-x-auto border-b border-slate-800/70 px-4 py-2">
                  {['All', ...SECTORS].map((s) => (
                    <button key={s} onClick={() => setSector(s)} className={cn('shrink-0 rounded-md px-2 py-1 text-2xs font-medium transition', sector === s ? 'bg-slate-800 text-slate-50' : 'text-slate-500 hover:text-slate-300')}>{s}</button>
                  ))}
                </div>
                <div className="max-h-[520px] overflow-auto">
                  <table className="w-full min-w-[720px] text-xs">
                    <thead className="sticky top-0 z-10 bg-surface">
                      <tr className="border-b border-slate-800/70">
                        {COLS.map(([k, l]) => (
                          <th key={k} onClick={() => k !== 'spark' && setSort((s) => ({ k, d: s.k === k ? -s.d : -1 }))} className={cn('label cursor-pointer select-none px-3 py-2 font-semibold hover:text-slate-300', k !== 'ticker' && k !== 'spark' ? 'text-right' : 'text-left', sort.k === k && 'text-blue-400')}>
                            {l}{sort.k === k && (sort.d > 0 ? ' ↑' : ' ↓')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.ticker} onClick={() => setSel(r.ticker)} className={cn('cursor-pointer border-b border-slate-800/40 transition', sel === r.ticker ? 'bg-blue-500/[.07]' : 'hover:bg-slate-800/25')}>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="h-5 w-0.5 rounded-full" style={{ background: SECTOR_COLORS[r.sector] }} />
                              <div><p className="font-semibold text-slate-100">{r.ticker}</p><p className="max-w-[140px] truncate text-2xs text-slate-500">{r.name}</p></div>
                            </div>
                          </td>
                          <td className="num px-3 py-2 text-right"><FlashNumber value={r.price} dir={r.dir} className="text-slate-100">{r.price.toFixed(2)}</FlashNumber></td>
                          <td className={cn('num px-3 py-2 text-right', r.change >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{r.change >= 0 ? '+' : ''}{r.change.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right"><span className={cn('num rounded px-1.5 py-0.5 text-2xs font-semibold', r.changePct >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400')}>{fmtPct(r.changePct)}</span></td>
                          <td className="num px-3 py-2 text-right text-slate-400">{r.high.toFixed(2)}</td>
                          <td className="num px-3 py-2 text-right text-slate-400">{r.low.toFixed(2)}</td>
                          <td className="num px-3 py-2 text-right text-slate-400">{fmtKES(r.volume, { compact: true })}</td>
                          <td className="px-3 py-2"><Sparkline data={r.spark.slice(-24)} width={72} height={20} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : <Heatmap quotes={quotes} onPick={setSel} />}
          </Card>

          <Card data-tour="terminal-chart">
            <CardHeader label={selS?.sector} title={`${selS?.name} · ${sel}`} icon={LineChart}
              actions={<Link to={`/StockAnalyzer?t=${sel}`} className="text-2xs font-medium text-blue-400 hover:text-blue-300">Full analysis →</Link>} />
            <div className="p-4">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <LivePriceDisplay ticker={sel} size="lg" prefix="KES " />
                <div className="num flex gap-4 text-xs text-slate-300">
                  <span><span className="text-slate-500">O </span>{selQ.open.toFixed(2)}</span>
                  <span><span className="text-slate-500">H </span>{selQ.high.toFixed(2)}</span>
                  <span><span className="text-slate-500">L </span>{selQ.low.toFixed(2)}</span>
                  <span><span className="text-slate-500">PC </span>{selQ.prevClose.toFixed(2)}</span>
                </div>
              </div>
              <AdvancedPriceChart ticker={sel} height={320} />
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card data-tour="terminal-wire" className="flex max-h-[560px] flex-col">
            <CardHeader label="Event stream" title="The Wire" icon={Radio} iconTone="text-rose-400" actions={<span className="h-2 w-2 animate-pulseDot rounded-full bg-rose-500" />} />
            <div className="flex-1 space-y-px overflow-y-auto p-2">
              {wire.map((w) => (
                <div key={w.id} className="animate-fadeUp rounded-lg px-2.5 py-2 transition hover:bg-slate-800/30">
                  <div className="flex items-center gap-2">
                    <span className="num text-2xs text-slate-600">{EAT_TIME(w.t)}</span>
                    <Badge tone={w.tone} className="!px-1 !py-0 !text-xxs">{w.tag}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-300">{w.text}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader label="Cross-asset" title="Global markets" icon={Globe2} iconTone="text-cyan-400" />
            <div className="divide-y divide-slate-800/50">
              {GLOBAL_SYMBOLS.map((g) => {
                const gq = quotes[g.ticker];
                return (
                  <div key={g.ticker} className="flex items-center gap-3 px-4 py-2">
                    <div className="w-20"><p className="text-xs font-semibold text-slate-200">{g.ticker}</p><p className="text-xxs uppercase tracking-wider text-slate-600">{g.asset}</p></div>
                    <Sparkline data={gq.spark.slice(-30)} width={60} height={18} fill={false} />
                    <FlashNumber value={gq.price} dir={gq.dir} className="num ml-auto text-xs text-slate-100">{fmtNum(gq.price, g.dp)}</FlashNumber>
                    <span className={cn('num w-14 text-right text-2xs', gq.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(gq.changePct)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
