import { useMemo, useState } from 'react';
import { ComposedChart, Bar, Line, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine, ReferenceArea } from 'recharts';
import { generateHistory } from './priceEngine';
import { useLivePrice } from './useLivePrice';
import { sma, bollinger } from '../../lib/indicators';
import { Segmented } from '../ui';
import { cn, fmtNum } from '../../lib/utils';

const RANGES = { '1M': 22, '3M': 66, '6M': 130, '1Y': 260 };

const Candle = (props) => {
  const { x, y, width, height, payload } = props;
  if (!payload || height == null) return null;
  const { open, close, high, low } = payload;
  const up = close >= open;
  const color = up ? '#10b981' : '#f43f5e';
  const ratio = height / (high - low || 1);
  const oy = y + (high - open) * ratio;
  const cy = y + (high - close) * ratio;
  const bodyTop = Math.min(oy, cy);
  const bodyH = Math.max(1, Math.abs(oy - cy));
  const cx = x + width / 2;
  const bw = Math.max(1, width * 0.7);
  return (
    <g>
      <line x1={cx} x2={cx} y1={y} y2={y + height} stroke={color} strokeWidth={1} />
      <rect x={cx - bw / 2} y={bodyTop} width={bw} height={bodyH} fill={up ? color : color} fillOpacity={up ? 0.9 : 0.9} rx={0.5} />
    </g>
  );
};

const Tip = ({ active, payload, dp }) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const chg = ((p.close - p.open) / p.open) * 100;
  return (
    <div className="rounded-lg border border-slate-800 bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="label mb-1.5">{p.date}</p>
      <div className="num grid grid-cols-2 gap-x-4 gap-y-0.5">
        <span className="text-slate-500">O</span><span className="text-right text-slate-200">{fmtNum(p.open, dp)}</span>
        <span className="text-slate-500">H</span><span className="text-right text-slate-200">{fmtNum(p.high, dp)}</span>
        <span className="text-slate-500">L</span><span className="text-right text-slate-200">{fmtNum(p.low, dp)}</span>
        <span className="text-slate-500">C</span><span className={cn('text-right', chg >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtNum(p.close, dp)}</span>
        <span className="text-slate-500">Vol</span><span className="text-right text-slate-400">{(p.volume / 1e3).toFixed(0)}K</span>
      </div>
    </div>
  );
};

export default function AdvancedPriceChart({ ticker, height = 360, defaultRange = '3M', zones = [], showControls = true, levels = [] }) {
  const [range, setRange] = useState(defaultRange);
  const [mode, setMode] = useState('candles');
  const [overlays, setOverlays] = useState({ sma20: true, sma50: true, bb: false });
  const live = useLivePrice(ticker);
  const dp = live?.dp ?? 2;

  const data = useMemo(() => {
    const hist = generateHistory(ticker).map((c) => ({ ...c }));
    if (live) {
      const last = hist[hist.length - 1];
      last.close = live.price;
      last.high = Math.max(last.high, live.price);
      last.low = Math.min(last.low, live.price);
    }
    const closes = hist.map((c) => c.close);
    const s20 = sma(closes, 20), s50 = sma(closes, 50), bb = bollinger(closes, 20, 2);
    const n = RANGES[range];
    return hist.map((c, i) => ({ ...c, range: [c.low, c.high], sma20: s20[i], sma50: s50[i], bbU: bb[i].upper, bbL: bb[i].lower })).slice(-n);
  }, [ticker, range, live?.price]); // eslint-disable-line react-hooks/exhaustive-deps

  const lo = Math.min(...data.map((d) => d.low));
  const hi = Math.max(...data.map((d) => d.high));
  const pad = (hi - lo) * 0.08;
  const maxVol = Math.max(...data.map((d) => d.volume));
  const up = data.at(-1).close >= data[0].close;

  return (
    <div>
      {showControls && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Segmented options={Object.keys(RANGES)} value={range} onChange={setRange} />
          <Segmented options={[{ value: 'candles', label: 'Candles' }, { value: 'area', label: 'Area' }]} value={mode} onChange={setMode} />
          <div className="ml-auto flex items-center gap-1">
            {[['sma20', 'SMA 20', 'text-amber-300 border-amber-500/30 bg-amber-500/10'], ['sma50', 'SMA 50', 'text-purple-300 border-purple-500/30 bg-purple-500/10'], ['bb', 'BB', 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10']].map(([k, l, c]) => (
              <button key={k} onClick={() => setOverlays((o) => ({ ...o, [k]: !o[k] }))} className={cn('chip transition', overlays[k] ? c : 'border-slate-800 text-slate-500 hover:text-slate-300')}>{l}</button>
            ))}
          </div>
        </div>
      )}
      <div style={{ height }}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`area-${ticker}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0.3} />
                <stop offset="100%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="0" />
            <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(d) => d.slice(5)} />
            <YAxis yAxisId="p" domain={[lo - pad, hi + pad]} orientation="right" tickLine={false} axisLine={false} width={56} tickFormatter={(v) => fmtNum(v, dp > 2 ? dp - 1 : dp)} />
            <YAxis yAxisId="v" domain={[0, maxVol * 4]} hide />
            <Tooltip content={<Tip dp={dp} />} />
            <Bar yAxisId="v" dataKey="volume" fill="#8b8b8b" opacity={0.35} isAnimationActive={false} />
            {zones.slice(-4).map((z, i) => (
              <ReferenceArea key={`zone-${i}`} yAxisId="p" y1={z.price_low} y2={z.price_high} fill={z.type === 'demand' ? '#10b981' : '#f43f5e'} fillOpacity={0.06} stroke={z.type === 'demand' ? '#10b981' : '#f43f5e'} strokeOpacity={0.25} strokeDasharray="3 3" />
            ))}
            {overlays.bb && <Line yAxisId="p" dataKey="bbU" stroke="#22d3ee" strokeOpacity={0.5} dot={false} strokeWidth={1} isAnimationActive={false} />}
            {overlays.bb && <Line yAxisId="p" dataKey="bbL" stroke="#22d3ee" strokeOpacity={0.5} dot={false} strokeWidth={1} isAnimationActive={false} />}
            {mode === 'candles'
              ? <Bar yAxisId="p" dataKey="range" shape={<Candle />} isAnimationActive={false} />
              : <Area yAxisId="p" dataKey="close" stroke={up ? '#10b981' : '#f43f5e'} strokeWidth={2} fill={`url(#area-${ticker})`} isAnimationActive={false} />}
            {overlays.sma20 && <Line yAxisId="p" dataKey="sma20" stroke="#fbbf24" dot={false} strokeWidth={1.3} isAnimationActive={false} />}
            {overlays.sma50 && <Line yAxisId="p" dataKey="sma50" stroke="#a78bfa" dot={false} strokeWidth={1.3} isAnimationActive={false} />}
            {levels.map((l, i) => <ReferenceLine key={`level-${i}`} yAxisId="p" y={l.value} stroke={l.color} strokeDasharray="4 4" label={{ value: l.label, position: 'insideLeft', fill: l.color, fontSize: 10 }} />)}
            {live && <ReferenceLine yAxisId="p" y={live.price} stroke={up ? '#10b981' : '#f43f5e'} strokeDasharray="2 2" label={{ value: fmtNum(live.price, dp), position: 'right', fill: '#fff', fontSize: 10 }} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
