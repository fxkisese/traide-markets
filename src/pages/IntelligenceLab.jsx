import { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, ReferenceLine, Tooltip } from 'recharts';
import { FlaskConical, Grid3x3, Compass, SlidersHorizontal, Layers, Sparkles } from 'lucide-react';
import { Card, CardHeader, PageHeader, Badge, ScoreRing, ChartTooltip } from '../components/ui';
import { generateHistory } from '../components/market/priceEngine';
import { useLivePrices } from '../components/market/useLivePrice';
import { NSE_STOCKS, SECTORS, SECTOR_COLORS } from '../components/nse/nseData';
import { returns } from '../lib/indicators';
import { cn, fmtPct, avg } from '../lib/utils';

const MATRIX = ['SCOM', 'EQTY', 'KCB', 'EABL', 'KPLC', 'USDKES', 'BRENT', 'XAUUSD', 'US500', 'BTCUSD'];

const corr = (a, b) => {
  const n = Math.min(a.length, b.length);
  const x = a.slice(-n), y = b.slice(-n);
  const mx = avg(x), my = avg(y);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return num / Math.sqrt(dx * dy || 1);
};

// Illustrative sensitivity of sectors to macro shocks (% move per 1 unit of shock).
const SENS = {
  Banking: { fx: -0.6, oil: -0.2, rate: 0.9 },
  Telecommunication: { fx: -0.8, oil: -0.1, rate: -0.4 },
  Manufacturing: { fx: -1.1, oil: -0.6, rate: -0.5 },
  'Energy & Petroleum': { fx: -1.4, oil: -0.3, rate: -0.7 },
  Insurance: { fx: -0.4, oil: -0.1, rate: 0.5 },
  Construction: { fx: -0.9, oil: -0.5, rate: -0.8 },
  Investment: { fx: -0.7, oil: -0.2, rate: -0.6 },
  'Commercial & Services': { fx: -1.6, oil: -1.2, rate: -0.4 },
};

export default function IntelligenceLab() {
  const quotes = useLivePrices();
  const [shock, setShock] = useState({ fx: 3, oil: 10, rate: 0.5 });

  const matrix = useMemo(() => {
    const r = Object.fromEntries(MATRIX.map((t) => [t, returns(generateHistory(t).slice(-61).map((c) => c.close))]));
    return MATRIX.map((a) => MATRIX.map((b) => corr(r[a], r[b])));
  }, []);

  const rs = useMemo(() => SECTORS.map((sec) => {
    const ss = NSE_STOCKS.filter((s) => s.sector === sec);
    const perf = (n) => avg(ss, (s) => { const h = generateHistory(s.ticker); return ((h.at(-1).close - h.at(-1 - n).close) / h.at(-1 - n).close) * 100; });
    return { sector: sec, m1: perf(21), m3: perf(63), m6: perf(126) };
  }).sort((a, b) => b.m3 - a.m3), []);

  const riskOn = (quotes.US500.changePct + quotes.NAS100.changePct + quotes.BTCUSD.changePct / 3) / 3 - quotes.VIX.changePct / 8 - quotes.XAUUSD.changePct / 4;
  const regime = Math.max(5, Math.min(95, 50 + riskOn * 25));

  const impact = SECTORS.map((s) => ({ sector: s, impact: SENS[s].fx * shock.fx * 0.5 + SENS[s].oil * shock.oil * 0.08 + SENS[s].rate * shock.rate * 2 })).sort((a, b) => b.impact - a.impact);

  const cellColor = (v) => v >= 0 ? `rgba(16,185,129,${Math.abs(v) * 0.75})` : `rgba(244,63,94,${Math.abs(v) * 0.75})`;

  return (
    <div className="space-y-4">
      <PageHeader icon={FlaskConical} eyebrow="Intelligence" title="Intelligence Lab" subtitle="Macro drivers, cross-asset relationships, regime detection and scenario testing" tone="purple" />

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card data-tour="lab-matrix">
          <CardHeader label="60-day daily returns" title="Cross-asset correlation matrix" icon={Grid3x3} iconTone="text-purple-400" />
          <div className="overflow-x-auto p-4">
            <div className="grid min-w-[560px] gap-0.5" style={{ gridTemplateColumns: `64px repeat(${MATRIX.length}, 1fr)` }}>
              <div />
              {MATRIX.map((t) => <p key={t} className="pb-1 text-center text-xxs font-semibold text-slate-500">{t}</p>)}
              {MATRIX.map((a, i) => [
                <p key={a} className="flex items-center text-xxs font-semibold text-slate-400">{a}</p>,
                ...MATRIX.map((b, j) => (
                  <div key={a + b} title={`${a} / ${b}: ${matrix[i][j].toFixed(2)}`} className="grid aspect-square place-items-center rounded-[3px] transition hover:ring-1 hover:ring-slate-200/40" style={{ background: i === j ? '#e5e5e5' : cellColor(matrix[i][j]) }}>
                    <span className="num text-xxs text-slate-50/80">{i === j ? '' : matrix[i][j].toFixed(1)}</span>
                  </div>
                )),
              ])}
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-2xs text-slate-500"><span>−1</span><span className="h-2 w-40 rounded-full bg-gradient-to-r from-rose-500 via-slate-800 to-emerald-500" /><span>+1</span></div>
            <p className="mt-2 text-center text-2xs text-slate-600">Computed on simulated series. Low cross-correlation means diversification benefit.</p>
          </div>
        </Card>
        <Card data-tour="lab-regime" className="flex flex-col items-center p-5 text-center">
          <Compass className="h-5 w-5 text-cyan-400" />
          <p className="label mt-2">Global risk regime</p>
          <div className="mt-4"><ScoreRing value={regime} size={150} label={regime > 60 ? 'Risk-on' : regime < 40 ? 'Risk-off' : 'Mixed'} tone={regime > 60 ? '#10b981' : regime < 40 ? '#f43f5e' : '#f59e0b'} /></div>
          <div className="mt-4 w-full space-y-1.5 text-left text-xs">
            {[['US500', quotes.US500.changePct], ['NAS100', quotes.NAS100.changePct], ['VIX', quotes.VIX.changePct], ['Gold', quotes.XAUUSD.changePct], ['BTC', quotes.BTCUSD.changePct]].map(([l, v]) => (
              <div key={l} className="flex justify-between"><span className="text-slate-500">{l}</span><span className={cn('num', v >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(v)}</span></div>
            ))}
          </div>
          <p className="mt-4 text-2xs leading-relaxed text-slate-500">Risk-on regimes historically favour frontier-market inflows. Risk-off regimes favour the dollar and gold.</p>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card data-tour="lab-scenario">
          <CardHeader label="What-if" title="Kenya macro scenario simulator" icon={SlidersHorizontal} iconTone="text-amber-400" actions={<Badge tone="slate">illustrative model</Badge>} />
          <div data-tour="lab-sliders" className="grid gap-4 p-4 sm:grid-cols-3">
            {[['fx', 'KES depreciation', '%', -5, 15, 0.5], ['oil', 'Oil price shock', '%', -30, 40, 1], ['rate', 'CBK rate change', 'pp', -2, 2, 0.25]].map(([k, l, u, mn, mx, st]) => (
              <div key={k}>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-400">{l}</span><span className="num font-semibold text-slate-50">{shock[k] > 0 ? '+' : ''}{shock[k]}{u}</span></div>
                <input type="range" min={mn} max={mx} step={st} value={shock[k]} onChange={(e) => setShock({ ...shock, [k]: Number(e.target.value) })} className="w-full accent-amber-500" />
              </div>
            ))}
          </div>
          <div data-tour="lab-impact" className="h-[260px] px-3 pb-3">
            <ResponsiveContainer>
              <BarChart data={impact} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `${v.toFixed(1)}%`} />
                <YAxis type="category" dataKey="sector" tickLine={false} axisLine={false} width={130} />
                <ReferenceLine x={0} stroke="#8b8b8b" />
                <Tooltip content={<ChartTooltip formatter={(v) => fmtPct(v)} />} />
                <Bar dataKey="impact" name="Est. impact" radius={[0, 4, 4, 0]} barSize={14}>{impact.map((d) => <Cell key={d.sector} fill={d.impact >= 0 ? '#10b981' : '#f43f5e'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="flex gap-2 border-t border-slate-800/70 px-4 py-3 text-xs text-slate-400"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-400" />Best positioned: <span className="text-emerald-400">{impact[0].sector}</span>. Most exposed: <span className="text-rose-400">{impact.at(-1).sector}</span>. Banks tend to benefit from higher rates via margins. Importers and FX-indebted utilities suffer most from a weaker shilling.</p>
        </Card>

        <Card data-tour="lab-strength">
          <CardHeader label="Rotation" title="Sector relative strength" icon={Layers} />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="label border-b border-slate-800/70 text-left">{['Sector', '1M', '3M', '6M', 'Trend'].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rs.map((r, i) => (
                  <tr key={r.sector} className="border-b border-slate-800/40">
                    <td className="px-4 py-2.5"><div className="flex items-center gap-2"><span className="num w-4 text-slate-600">{i + 1}</span><span className="h-2 w-2 rounded-sm" style={{ background: SECTOR_COLORS[r.sector] }} /><span className="text-slate-200">{r.sector}</span></div></td>
                    {['m1', 'm3', 'm6'].map((k) => <td key={k} className="px-4 py-2.5"><span className={cn('num rounded px-1.5 py-0.5 text-2xs font-semibold', r[k] >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400')}>{fmtPct(r[k], 1)}</span></td>)}
                    <td className="px-4 py-2.5"><Badge tone={r.m1 > r.m3 / 3 ? 'emerald' : 'rose'}>{r.m1 > r.m3 / 3 ? 'accelerating' : 'fading'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
