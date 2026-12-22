import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, Vote, Globe2, Droplets, ListChecks, Layers, Footprints, Landmark } from 'lucide-react';
import { Badge, Segmented, Select, Input, Field } from '../ui';
import * as K from './nseKnowledge';
import { STOCK_MAP } from './nseData';
import { cn, fmtKES, fmtPct } from '../../lib/utils';

/* ------------------------------- shared bits ------------------------------- */

const SOURCE_NOTE = { feed: 'today’s price from the feed', snapshot: 'the exchange’s latest close', demo: 'demo prices' };
const pct1 = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(1)}%`);
const dateShort = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const Note = ({ children, className }) => (
  <p className={cn('flex gap-1.5 text-2xs leading-relaxed text-slate-500', className)}><Info className="mt-px h-3 w-3 shrink-0" /><span>{children}</span></p>
);

const Intro = ({ children }) => <p className="max-w-3xl text-[13px] leading-relaxed text-slate-300">{children}</p>;

const Callout = ({ icon: Icon = Info, tone = 'slate', title, children }) => (
  <div className={cn('rounded-xl border p-3', { amber: 'border-amber-500/25 bg-amber-500/[.06]', rose: 'border-rose-500/25 bg-rose-500/[.06]', emerald: 'border-emerald-500/25 bg-emerald-500/[.06]', slate: 'border-slate-800 bg-slate-950/40' }[tone])}>
    <p className={cn('mb-1 flex items-center gap-1.5 text-xs font-semibold', { amber: 'text-amber-300', rose: 'text-rose-300', emerald: 'text-emerald-300', slate: 'text-slate-200' }[tone])}><Icon className="h-3.5 w-3.5" />{title}</p>
    <div className="text-xs leading-relaxed text-slate-400">{children}</div>
  </div>
);

const Tile = ({ label, value, sub, className }) => (
  <div className={cn('rounded-xl border border-slate-800 bg-slate-950/40 p-3', className)}>
    <p className="label">{label}</p>
    <p className="mt-1 text-lg font-semibold text-slate-50">{value}</p>
    {sub && <p className="mt-0.5 text-2xs text-slate-500">{sub}</p>}
  </div>
);

const StockLink = ({ t }) => (STOCK_MAP[t]
  ? <Link to={`/StockAnalyzer?t=${t}`} className="font-semibold text-blue-400 hover:underline" title={`Analyse ${t}`}>{t}</Link>
  : <span className="font-semibold text-slate-100">{t}</span>);

/** Bars either side of zero, gains in emerald and losses in rose, each with its value written out. */
function SourceBars({ items, label }) {
  const max = Math.max(0.5, ...items.filter((i) => Number.isFinite(i.value)).map((i) => Math.abs(i.value)));
  return (
    <div role="table" aria-label={label} className="space-y-1">
      {items.map((it) => {
        const ok = Number.isFinite(it.value);
        const w = ok ? `${(Math.abs(it.value) / max) * 50}%` : 0;
        return (
          <div key={it.label} role="row" className={cn('grid grid-cols-[minmax(96px,140px)_1fr_64px] items-center gap-3 py-1 text-xs', it.total && 'border-t border-slate-800 pt-2')}>
            <span role="rowheader" className={it.total ? 'font-semibold text-slate-100' : 'text-slate-400'}>{it.label}</span>
            <div className="relative h-3" aria-hidden="true">
              <div className="absolute inset-y-[-3px] left-1/2 w-px bg-slate-700" />
              {ok && it.value !== 0 && (
                <div className={cn('absolute inset-y-0', it.value > 0 ? 'left-1/2 rounded-r bg-emerald-500' : 'right-1/2 rounded-l bg-rose-500', !it.total && 'opacity-70')} style={{ width: w }} />
              )}
            </div>
            <span role="cell" className={cn('num text-right', it.total ? 'font-semibold text-slate-100' : 'text-slate-300')}>{ok ? fmtPct(it.value, 1) : '—'}</span>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------- Dividends -------------------------------- */

export function DividendsLens({ data }) {
  const [scope, setScope] = useState('payers');
  const [tax, setTax] = useState('gross');
  const rows = useMemo(() => data.stocks.map((r) => ({ ...K.dividendProfile(r.stock, r.price), source: r.source }))
    .filter((p) => (scope === 'covered' ? p.verdict === 'sustainable' : scope === 'payers' ? p.dps > 0 : true))
    .sort((a, b) => b.yield - a.yield), [data.stocks, scope]);
  const net = tax === 'net' ? 0.95 : 1;
  const traps = data.stocks.map((r) => K.dividendProfile(r.stock, r.price)).filter((p) => p.trap);
  const { special } = K.RECAP_2024;

  return (
    <div className="space-y-4">
      <Intro>
        The NSE is a dividend-minded market: investors often pay a premium for a company with a strong dividend record.
        But a dividend is never guaranteed. Each company sets its own policy, and some keep profits to reinvest. Before trusting a yield,
        check that earnings <b>cover</b> the payout and are not shrinking.
      </Intro>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Which stocks" value={scope} onChange={setScope} options={[{ value: 'payers', label: 'Dividend payers' }, { value: 'covered', label: 'Covered only' }, { value: 'all', label: 'All tracked' }]} />
        <Segmented ariaLabel="Yield before or after tax" value={tax} onChange={setTax} options={[{ value: 'gross', label: 'Gross yield' }, { value: 'net', label: 'After 5% WHT' }]} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-left text-slate-400">
                {['Stock', 'Price', 'Dividend / share', tax === 'net' ? 'Net yield' : 'Yield', 'Cover', 'P/E', 'Verdict', 'Why'].map((h, i) => (
                  <th key={h} scope="col" className={cn('px-3 py-2 font-semibold', i > 0 && i < 6 && 'text-right')}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {rows.map((p) => {
                const v = K.DIVIDEND_VERDICT[p.verdict];
                return (
                  <tr key={p.ticker} className="align-top hover:bg-slate-800/30">
                    <td className="px-3 py-2"><StockLink t={p.ticker} /><p className="text-2xs text-slate-500">{p.sector}</p></td>
                    <td className="num px-3 py-2 text-right text-slate-200">{p.price.toFixed(2)}</td>
                    <td className="num px-3 py-2 text-right text-slate-300">{p.dps ? p.dps.toFixed(2) : '—'}</td>
                    <td className="num px-3 py-2 text-right font-medium text-slate-50">{p.dps ? pct1(p.yield * net) : '—'}</td>
                    <td className="num px-3 py-2 text-right text-slate-300">{p.cover ? `${p.cover.toFixed(1)}×` : '—'}</td>
                    <td className="num px-3 py-2 text-right text-slate-300">{p.pe ? `${p.pe.toFixed(1)}×` : 'n/a'}</td>
                    <td className="px-3 py-2"><Badge tone={v.tone}>{v.label}</Badge>{p.trap && <Badge tone="rose" className="ml-1">yield trap?</Badge>}</td>
                    <td className="max-w-[260px] px-3 py-2 text-slate-400">{p.reasons.join(' ')}</td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-500">No stock matches this filter.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-3">
          <Callout icon={AlertTriangle} tone={traps.length ? 'rose' : 'emerald'} title={traps.length ? `${traps.length} possible yield trap${traps.length > 1 ? 's' : ''}` : 'No yield traps flagged'}>
            {traps.length
              ? <>{traps.map((t, i) => <span key={t.ticker}>{i > 0 && ', '}<b className="text-slate-200">{t.ticker}</b> ({pct1(t.yield)}, cover {t.cover ? `${t.cover.toFixed(1)}×` : 'none'})</span>)}. A high yield on thin or shrinking earnings is often a cut waiting to happen.</>
              : 'None of the high yields rests on thin or shrinking earnings in the reference data.'}
          </Callout>
          <Callout icon={Info} title="One-offs are not income">
            In 2024 {special.name} paid a special dividend of KES {special.dps} a share (reported). A special payout is a one-off: never count it as a yearly yield.
            {K.isSuspended(special.ticker) && <> {special.ticker} now shows as suspended on the exchange’s list.</>}
          </Callout>
          <Callout icon={CheckCircle2} title="Before you buy for income">
            Check the book-closure date (you must be on the register before it), whether profit covers the payout, and whether you are paying for the dividend in a pre-closure run-up.
          </Callout>
        </div>
      </div>
      <Note>
        Dividend per share and earnings: the reference full-year figures in the app’s data. Yield and P/E use {SOURCE_NOTE[data.priceSource] || 'today’s prices'}.
        WHT: the 5% withholding tax Kenyan residents pay on listed dividends (non-residents pay more). Verify against each company’s latest announcement before acting.
      </Note>
    </div>
  );
}

/* ------------------------------ Returns and FX ----------------------------- */

const PERIODS = [{ value: 91, label: '3M' }, { value: 182, label: '6M' }, { value: 365, label: '1Y' }];

export function ReturnsLens({ data }) {
  const [days, setDays] = useState(365);
  const [sel, setSel] = useState('SCOM');
  const rows = useMemo(() => data.stocks.map((r) => ({
    t: r.stock.ticker, name: r.stock.name,
    src: K.returnSources({ stock: r.stock, candles: r.candles, price: r.price, fxCandles: data.fxCandles, fxRate: data.fxRate, days }),
  })).filter((r) => r.src).sort((a, b) => (b.src.usd ?? b.src.kes) - (a.src.usd ?? a.src.kes)), [data, days]);
  const fx = K.changeOver(data.fxCandles, days, data.fxRate);
  const fxMove = fx ? K.kesMoveVsUsd(fx.from, fx.to) : null;
  const cur = rows.find((r) => r.t === sel) || rows[0];
  const r = K.RECAP_2024;
  const periodLabel = PERIODS.find((p) => p.value === days).label;

  return (
    <div className="space-y-4">
      <Intro>
        A return on the NSE has up to three sources: the <b>share price</b>, <b>dividends</b> and, if you count your money in dollars, the <b>shilling</b>.
        In 2024 the price and the currency pulled the same way: NASI rose about {r.nasi}% in shillings while the shilling gained about {r.kesVsUsd}% against the dollar.
        Compounded, {r.nasi}% and {r.kesVsUsd}% make about {K.compound(r.nasi, r.kesVsUsd).toFixed(0)}%, close to the reported {r.usdTotalReturn}% total return
        in dollar terms (the inputs are rounded). Separate the two before judging a result: a currency gain can reverse on its own.
      </Intro>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Period" value={days} onChange={setDays} options={PERIODS} />
        <Badge tone={fxMove == null ? 'slate' : fxMove >= 0 ? 'emerald' : 'rose'}>
          {fxMove == null ? 'USD/KES history unavailable' : `Shilling ${fxMove >= 0 ? 'up' : 'down'} ${Math.abs(fxMove).toFixed(1)}% vs USD (${periodLabel})`}
        </Badge>
      </div>
      {!rows.length ? (
        <Callout icon={Info} title="Price history is not loaded">
          Daily closes for the tracked stocks are not available right now, so returns cannot be split by source. The 2024 example above still shows the method.
        </Callout>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <div className="rounded-xl border border-slate-800 p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-100">Where the return came from</p>
              <Select className="ml-auto h-8 w-32 py-0 text-xs" aria-label="Stock" value={cur.t} onChange={(e) => setSel(e.target.value)} options={rows.map((x) => x.t)} />
            </div>
            <SourceBars label={`${cur.t} return by source, ${periodLabel}`} items={[
              { label: 'Share price', value: cur.src.price },
              { label: 'Dividends (approx.)', value: cur.src.dividend },
              { label: 'In shillings', value: cur.src.kes, total: true },
              { label: 'Shilling vs USD', value: cur.src.fx },
              { label: 'In US dollars', value: cur.src.usd, total: true },
            ]} />
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {cur.src.usd == null
                ? `${cur.t} returned ${fmtPct(cur.src.kes, 1)} in shillings over ${periodLabel}. Without USD/KES history the dollar view is not available.`
                : `Since ${dateShort(cur.src.from)}, a shilling-based holder of ${cur.t} made ${fmtPct(cur.src.kes, 1)}; a dollar-based holder made ${fmtPct(cur.src.usd, 1)}. The ${Math.abs(cur.src.currencyEffect).toFixed(1)}-point gap is the currency, not the company: (1 ${cur.src.kes < 0 ? '−' : '+'} ${Math.abs(cur.src.kes / 100).toFixed(3)}) × (1 ${cur.src.fx < 0 ? '−' : '+'} ${Math.abs(cur.src.fx / 100).toFixed(3)}) − 1 = ${fmtPct(cur.src.usd, 1)}.`}
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs sm:min-w-[420px]">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400">
                  {['Stock', 'Price', '+ Dividends', '= In KES', '= In USD'].map((h, i) => <th key={h} scope="col" className={cn('px-3 py-2 font-semibold', i ? 'text-right' : 'text-left', (i === 1 || i === 2) && 'hidden sm:table-cell')}>{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {rows.map((x) => (
                  <tr key={x.t} onClick={() => setSel(x.t)} aria-selected={x.t === cur.t} className={cn('cursor-pointer', x.t === cur.t ? 'bg-blue-500/[.08]' : 'hover:bg-slate-800/30')}>
                    <td className="px-3 py-1.5 font-semibold text-slate-100">{x.t}</td>
                    {[x.src.price, x.src.dividend, x.src.kes, x.src.usd].map((v, i) => (
                      <td key={i} className={cn('num px-3 py-1.5 text-right', i >= 2 ? 'font-medium' : 'hidden sm:table-cell', v > 0 ? 'text-emerald-400' : v < 0 ? 'text-rose-400' : 'text-slate-400')}>{Number.isFinite(v) ? fmtPct(v, 1) : '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Note>
        {data.sim ? 'Demo data. ' : ''}Price and currency moves come from daily closes on the app’s price feed. Dividends are the reference yearly payout spread evenly over the period,
        so they are approximate: real dividends arrive on set dates. The 2024 figures are as reported.
      </Note>
    </div>
  );
}

/* ------------------------------- Your goal -------------------------------- */

export function GoalLens({ data }) {
  const [style, setStyle] = useState('income');
  const s = K.RETURN_STYLES.find((x) => x.value === style);
  const { ranked, marketPE } = useMemo(() => K.rankForStyle(style, data.stocks), [style, data.stocks]);

  return (
    <div className="space-y-4">
      <Intro>
        Match the method to where you want the return to come from. Income investors care most about the payout and the price they pay for it;
        growth investors need earnings that keep rising and must watch for the story changing. One approach does not fit every company.
      </Intro>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented ariaLabel="Return style" value={style} onChange={setStyle} options={K.RETURN_STYLES.map(({ value, label }) => ({ value, label }))} />
        <p className="text-xs text-slate-400">{s.blurb}</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <ol className="divide-y divide-slate-800/60 rounded-xl border border-slate-800">
          {ranked.slice(0, 6).map((r, i) => (
            <li key={r.stock.ticker} className="flex gap-3 px-4 py-3">
              <span className="num mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-900 text-2xs font-semibold text-slate-300">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StockLink t={r.stock.ticker} />
                  <span className="truncate text-xs text-slate-400">{r.stock.name}</span>
                  <span className="ml-auto flex flex-wrap gap-1">
                    {r.div.dps > 0 && <Badge>{pct1(r.div.yield)} yield</Badge>}
                    {r.div.pe && <Badge>P/E {r.div.pe.toFixed(1)}×</Badge>}
                    <Badge tone={K.DIVIDEND_VERDICT[r.div.verdict].tone}>{K.DIVIDEND_VERDICT[r.div.verdict].label}</Badge>
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{[...new Set(r.reasons)].join(' ')}</p>
              </div>
            </li>
          ))}
          {!ranked.length && <li className="px-4 py-6 text-center text-xs text-slate-500">No tracked stock fits this style right now.</li>}
        </ol>
        <div className="space-y-3">
          <Callout icon={ListChecks} title={`What to watch: ${s.label.toLowerCase()}`}>
            <ul className="list-disc space-y-0.5 pl-4">{s.watch.map((w) => <li key={w}>{w}</li>)}</ul>
          </Callout>
          <Callout icon={Layers} title="Read the three statements">
            <ul className="space-y-1.5">{K.STATEMENTS.map((st) => <li key={st.name}><b className="text-slate-200">{st.name}.</b> {st.asks} {st.check}</li>)}</ul>
          </Callout>
        </div>
      </div>
      <Note>
        A screen on reference fundamentals and today’s prices{marketPE ? ` (market median P/E ${marketPE.toFixed(1)}×)` : ''}, not advice. The trend check uses real daily closes where there are 200 of them.
        Prices on the NSE move in cycles, so re-check what you own each results season instead of buying and forgetting.
      </Note>
    </div>
  );
}

/* --------------------------------- Costs ---------------------------------- */

export function CostsLens({ data }) {
  const payers = data.stocks.filter((r) => r.stock.dy > 0);
  const [pick, setPick] = useState('example');
  const [shares, setShares] = useState('100');
  const [rate, setRate] = useState(() => (data.feeRate * 100).toFixed(2));
  const row = data.stocks.find((r) => r.stock.ticker === pick);
  const price = row ? row.price : 18;
  const autoYield = row ? K.dividendProfile(row.stock, row.price).yield : 7;
  const [yieldIn, setYieldIn] = useState('');
  const yld = yieldIn === '' ? autoYield : Number(yieldIn) || 0;
  const n = Math.max(0, Math.floor(Number(shares) || 0));
  const r = Math.min(0.1, Math.max(0, (Number(rate) || 0) / 100));
  const c = K.tradeCost({ price, shares: n, rate: r });
  const drags = K.HOLDING_PERIODS.map((h) => ({ ...h, v: K.turnoverDrag(c.roundTrip, h.days) }));
  const max = Math.max(yld, ...drags.map((d) => d.v)) || 1;
  const monthsOfDividends = yld > 0 ? (c.roundTrip / yld) * 12 : null;
  const [lo, hi] = K.BROKERAGE_BAND;
  const scale = (v) => `${Math.min(100, Math.max(0, ((v - 0.01) / 0.015) * 100))}%`; // track runs 1.0%–2.5%

  return (
    <div className="space-y-4">
      <Intro>
        Every buy and every sell carries charges, typically about {(lo * 100).toFixed(2)}% to {(hi * 100).toFixed(0)}% of the trade’s value.
        A share has to rise by the round-trip cost before you make anything. Watching your stocks closely is good; trading them often is expensive.
      </Intro>
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-3 rounded-xl border border-slate-800 p-4">
          <Field label="Stock">
            <Select value={pick} onChange={(e) => { setPick(e.target.value); setYieldIn(''); }}
              options={[{ value: 'example', label: 'Example: KES 18 a share' }, ...data.stocks.map((x) => ({ value: x.stock.ticker, label: `${x.stock.ticker} · KES ${x.price.toFixed(2)}` }))]} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Shares" hint={c.oddLot ? 'Odd lot: allowed now' : `${n / K.BOARD_LOT || 0} board lot${n === K.BOARD_LOT ? '' : 's'}`}>
              <Input type="number" min="1" step="1" inputMode="numeric" value={shares} onChange={(e) => setShares(e.target.value)} />
            </Field>
            <Field label="Charges per side (%)" hint={data.feeFromProfile ? 'Your Profile rate' : 'App default; set yours in Profile'}>
              <Input type="number" min="0" max="10" step="0.05" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
            </Field>
          </div>
          <Field label="Dividend yield (%)" hint={row ? (row.stock.dy > 0 ? 'Reference payout at today’s price' : 'This stock pays no dividend') : 'Type the yield you expect'}>
            <Input type="number" min="0" step="0.1" inputMode="decimal" value={yieldIn === '' ? autoYield.toFixed(1) : yieldIn} onChange={(e) => setYieldIn(e.target.value)} />
          </Field>
          <div>
            <p className="label mb-1.5">Your rate against the typical range</p>
            <div className="relative h-2 rounded-full bg-slate-800" aria-hidden="true">
              <div className="absolute inset-y-0 rounded-full bg-slate-600" style={{ left: scale(lo), width: `calc(${scale(hi)} - ${scale(lo)})` }} />
              <div className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded bg-primary" style={{ left: scale(r) }} />
            </div>
            <div className="num mt-1 flex justify-between text-2xs text-slate-500"><span>1.0%</span><span>typical {(lo * 100).toFixed(2)}–{(hi * 100).toFixed(2)}%</span><span>2.5%</span></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Consideration" value={`KES ${fmtKES(c.value, { dp: 0 })}`} sub={`${n.toLocaleString()} × ${price.toFixed(2)}`} />
            <Tile label="Charges on the buy" value={`KES ${fmtKES(c.fee)}`} sub={`${(r * 100).toFixed(2)}% of the value`} />
            <Tile label="Total to pay" value={`KES ${fmtKES(c.total, { dp: 0 })}`} />
            <Tile label="Break-even sell price" value={`KES ${c.breakEven.toFixed(2)}`} sub={`+${c.roundTrip.toFixed(2)}% after selling charges`} />
          </div>
          <div className="rounded-xl border border-slate-800 p-4">
            <p className="text-sm font-semibold text-slate-100">Yearly charges if you sell and buy back every…</p>
            <p className="mb-3 text-2xs text-slate-500">Each round trip costs {c.roundTrip.toFixed(2)}%. Bars in rose cost more each year than a {yld.toFixed(1)}% dividend pays.</p>
            <div role="table" aria-label="Yearly charges by holding period" className="space-y-1.5">
              {drags.map((d) => (
                <div key={d.days} role="row" className="grid grid-cols-[72px_1fr_56px] items-center gap-3 text-xs">
                  <span role="rowheader" className="text-slate-400">{d.label}</span>
                  <div className="relative h-3" aria-hidden="true">
                    <div className={cn('absolute inset-y-0 left-0 rounded-r', d.v > yld && yld > 0 ? 'bg-rose-500/80' : 'bg-slate-500/70')} style={{ width: `${(d.v / max) * 100}%` }} />
                    {yld > 0 && <div className="absolute inset-y-[-3px] w-px bg-emerald-500" style={{ left: `${(yld / max) * 100}%` }} />}
                  </div>
                  <span role="cell" className="num text-right text-slate-200">{pct1(d.v)}</span>
                </div>
              ))}
            </div>
            {yld > 0 && <p className="mt-2 flex items-center gap-1.5 text-2xs text-slate-500"><span className="inline-block h-3 w-px bg-emerald-500" />Dividend yield {yld.toFixed(1)}%</p>}
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {monthsOfDividends == null
                ? 'With no dividend coming in, only the price move pays for the charges.'
                : `One round trip costs about ${monthsOfDividends.toFixed(1)} months of dividends at a ${yld.toFixed(1)}% yield.`}
            </p>
          </div>
        </div>
      </div>
      <Note>Charges here are one all-in rate per side (brokerage plus statutory levies). Your broker’s schedule may differ: set yours in Profile. The typical range is as reported.</Note>
    </div>
  );
}

/* ------------------------------ Risk and flows ----------------------------- */

export function RiskLens({ data }) {
  const e = data.election;
  const fx = K.changeOver(data.fxCandles, 91, data.fxRate);
  const fxMove = fx ? K.kesMoveVsUsd(fx.from, fx.to) : null;
  const l = data.liquidity;
  return (
    <div className="space-y-4">
      <Intro>
        Politics moves the Nairobi market. Foreign investors make up about {Math.round(K.FOREIGN_SHARE * 100)}% of it (reported), and election uncertainty
        can make them delay buying or sell. Because they are such a large share, that changes more than the mood: it changes who is buying and how easily you can trade.
      </Intro>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 p-4">
          <p className="label flex items-center gap-1.5"><Vote className="h-3.5 w-3.5" />Next general election</p>
          <p className="mt-2 text-2xl font-semibold text-slate-50">{e.daysTo} days</p>
          <p className="text-xs text-slate-400">{dateShort(e.next)}</p>
          <Badge tone={e.phase.tone} className="mt-2">{e.phase.label}</Badge>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{e.phase.note}</p>
        </div>
        <div className="rounded-xl border border-slate-800 p-4">
          <p className="label flex items-center gap-1.5"><Globe2 className="h-3.5 w-3.5" />Foreign money and the shilling</p>
          <p className="mt-2 text-2xl font-semibold text-slate-50">{fxMove == null ? '—' : fmtPct(fxMove, 1)}</p>
          <p className="text-xs text-slate-400">shilling vs USD, last 3 months{data.fxRate ? ` · USD/KES ${data.fxRate.toFixed(2)}` : ''}</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {fxMove == null ? 'USD/KES history is not available right now.' : fxMove >= 0
              ? 'A steady or firmer shilling adds to what foreign investors earn, which supports their buying.'
              : 'A weaker shilling takes a currency loss off every foreign investor’s return, on top of any price move.'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 p-4">
          <p className="label flex items-center gap-1.5"><Droplets className="h-3.5 w-3.5" />Where today’s trading is</p>
          <p className="mt-2 text-2xl font-semibold text-slate-50">KES {fmtKES(l.total, { compact: true })}</p>
          <p className="text-xs text-slate-400">value traded (est.) · {l.traded} of {l.listed} listings traded</p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {l.top[0] ? <>{l.top[0].ticker} alone is {(l.top1 * 100).toFixed(0)}% of it, and the top five {(l.top5 * 100).toFixed(0)}%. </> : null}
            When foreign investors step back, trading thins most outside these names.
          </p>
        </div>
      </div>
      <Callout icon={ListChecks} title={`In a ${e.phase.label.toLowerCase()}`}>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>Size each position so you could still sell it if trading dries up.</li>
          <li>Use limit orders; thin order books can fill market orders at poor prices.</li>
          <li>Write down which outcome would change your view of each holding, before the news arrives.</li>
          <li>Check the shilling and foreign buying and selling each week.</li>
        </ul>
      </Callout>
      <Note>
        The date is set by the Constitution: the second Tuesday of August every fifth year. A court petition or a repeat presidential poll can stretch the uncertainty, as in 2017.
        Value traded uses today’s board (feed volumes where available, otherwise the exchange’s snapshot).
      </Note>
    </div>
  );
}

/* --------------------------- Passive and diversify -------------------------- */

const SPREAD = {
  empty: ['slate', 'No open positions', 'Log NSE buys in the Journal tab to check how spread out you are.'],
  concentrated: ['rose', 'Concentrated', 'A few names or one sector carry most of the risk.'],
  partial: ['amber', 'Partly spread', 'Better, but one name or sector still dominates.'],
  spread: ['emerald', 'Well spread', 'Your holdings meet the rule of thumb.'],
};

export function PassiveLens({ data }) {
  const p = data.passive;
  const d = K.diversification(data.holdings);
  const [tone, label, body] = SPREAD[d.level];
  const fund = (r) => (
    <li key={r.ticker} className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-100">{r.ticker} <span className="font-normal text-slate-400">{r.name}</span></p><p className="text-2xs text-slate-500">{r.exposure}</p></div>
      <div className="text-right"><p className="num text-xs text-slate-100">KES {r.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p><p className="num text-2xs text-slate-500">{r.volume ? `${r.volume.toLocaleString('en-US')} traded` : 'no trades'}</p></div>
    </li>
  );
  return (
    <div className="space-y-4">
      <Intro>
        Big markets offer many index funds and ETFs for hands-off investing. Kenya has few local ones, so spreading your risk on the NSE is mostly up to you,
        and picking individual companies takes more time and skill. Overseas stocks and ETFs are a separate route to diversification.
      </Intro>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-800">
            <p className="border-b border-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200">Exchange-traded funds on the NSE · {p.etfs.length}</p>
            <ul className="divide-y divide-slate-800/60">{p.etfs.map(fund)}</ul>
          </div>
          <div className="rounded-xl border border-slate-800">
            <p className="border-b border-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200">Real-estate investment trusts (REITs) · {p.reits.length}</p>
            <ul className="divide-y divide-slate-800/60">{p.reits.map(fund)}</ul>
          </div>
          {!p.broadLocal.length && (
            <Callout icon={Info} title="No fund tracks the whole Kenyan market">
              None of the listed ETFs follows NASI, the NSE 20 or the NSE 25, so there is no one-ticket way to own the Kenyan market. Owning “the market” means building it yourself.
            </Callout>
          )}
        </div>
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-800 p-4">
            <p className="label">Your NSE holdings</p>
            <div className="mt-2 flex items-center gap-2"><Badge tone={tone}>{label}</Badge><span className="text-xs text-slate-400">{body}</span></div>
            {d.names > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Tile label="Stocks" value={d.names} />
                <Tile label="Sectors" value={d.sectors} />
                <Tile label="Largest" value={`${(d.topWeight * 100).toFixed(0)}%`} sub={d.top} />
              </div>
            )}
            <p className="mt-3 text-2xs text-slate-500">Rule of thumb: 8 or more stocks across at least 4 sectors, none above 25% of the total.</p>
          </div>
          <Callout icon={Globe2} title="Going offshore">
            Overseas stocks and ETFs widen what you can own. Understand the product, the currency you will hold and every charge before buying.
            {p.etfs.some((r) => /msci world/i.test(r.name)) && <> SMWF gives exposure to developed-market shares through the NSE itself.</>}
          </Callout>
        </div>
      </div>
      <Note>Funds and REITs from the exchange’s listings snapshot ({dateShort(p.asOf)}). Holdings are your open NSE journal trades at {SOURCE_NOTE[data.priceSource] || 'today’s prices'}.</Note>
    </div>
  );
}

/* ----------------------------- Getting started ----------------------------- */

export function StartLens() {
  return (
    <div className="space-y-4">
      <Intro>
        You buy NSE shares through a stockbroker, not from the company. Four bodies make the market work, and you earn in two ways:
        <b> capital appreciation</b> (selling for more than you paid) and <b>dividends</b> (a share of profits, when the company pays one).
      </Intro>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {K.MARKET_PLAYERS.map((m) => (
          <div key={m.key} className="rounded-xl border border-slate-800 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-100"><Landmark className="h-3.5 w-3.5 text-slate-500" />{m.key}</p>
            <p className="text-2xs text-slate-500">{m.name}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{m.role}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-slate-800 p-4">
        <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-100"><Footprints className="h-4 w-4 text-slate-500" />Your first trade, step by step</p>
        <ol className="grid gap-3 md:grid-cols-5">
          {K.GETTING_STARTED.map((s, i) => (
            <li key={s.title} className="rounded-lg bg-slate-950/40 p-3">
              <span className="num grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-2xs font-semibold text-slate-300">{i + 1}</span>
              <p className="mt-2 text-xs font-semibold text-slate-100">{s.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-xs text-slate-400">
        Next: the <Link to="/NSEHub?tab=academy" className="font-medium text-blue-400 hover:underline">Academy tab</Link> teaches each step, and
        the <Link to="/NSEHub?tab=coach" className="font-medium text-blue-400 hover:underline">Coach</Link> answers questions about fees, dividends and getting started.
      </p>
    </div>
  );
}
