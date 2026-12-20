import { useEffect, useMemo, useState } from 'react';
import { cn } from '../../lib/utils';

/*
 * Trading session hours, in each market's own time zone.
 * Converting through Intl means daylight-saving shifts are handled for us.
 */
export const SESSIONS = [
  { id: 'sydney', name: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16, color: '#7c3aed', forex: true },
  { id: 'tokyo', name: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18, color: '#db2777', forex: true },
  { id: 'london', name: 'London', tz: 'Europe/London', open: 8, close: 17, color: '#2563eb', forex: true },
  { id: 'newyork', name: 'New York', tz: 'America/New_York', open: 8, close: 17, color: '#d97706', forex: true },
  { id: 'nse', name: 'Nairobi (NSE)', tz: 'Africa/Nairobi', open: 9, close: 15, color: '#059669', forex: false },
];

const DAY = 1440;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const mod = (n, m) => ((n % m) + m) % m;
const isWeekday = (dow) => dow >= 1 && dow <= 5;

function zoned(date, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', weekday: 'short',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(date).map(({ type, value }) => [type, value]),
  );
  const h = Number(p.hour) % 24;
  return {
    y: +p.year, mo: +p.month, d: +p.day, h, m: +p.minute, s: +p.second,
    dow: WEEKDAYS.indexOf(p.weekday),
    mins: h * 60 + +p.minute + +p.second / 60,
  };
}

function tzOffset(date, tz) {
  const z = zoned(date, tz);
  return Math.round((Date.UTC(z.y, z.mo - 1, z.d, z.h, z.m, z.s) - date.getTime()) / 60000);
}

export function sessionStates(now = new Date()) {
  const localOffset = -now.getTimezoneOffset();
  return SESSIONS.map((s) => {
    const z = zoned(now, s.tz);
    const openMin = s.open * 60;
    const closeMin = s.close * 60;
    const isOpen = isWeekday(z.dow) && z.mins >= openMin && z.mins < closeMin;

    let minutesToChange;
    if (isOpen) minutesToChange = closeMin - z.mins;
    else if (isWeekday(z.dow) && z.mins < openMin) minutesToChange = openMin - z.mins;
    else {
      let days = 1;
      while (!isWeekday((z.dow + days) % 7)) days++;
      minutesToChange = DAY - z.mins + (days - 1) * DAY + openMin;
    }

    const start = mod(openMin - tzOffset(now, s.tz) + localOffset, DAY);
    const duration = closeMin - openMin;
    return { ...s, isOpen, minutesToChange, start, end: mod(start + duration, DAY), duration };
  });
}

export function fmtDuration(min) {
  const m = Math.max(1, Math.round(min));
  const h = Math.floor(m / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}

const fmtClock = (min) => {
  const m = Math.round(mod(min, DAY)) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const listNames = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** One sentence about session overlaps: the current one, or the next one today. */
function overlapSummary(states, nowMin) {
  const fx = states.filter((s) => s.forex);
  const openFx = fx.filter((s) => s.isOpen);

  if (openFx.length >= 2) {
    const closes = openFx.map((s) => s.minutesToChange).sort((a, b) => a - b);
    return `${listNames(openFx.map((s) => s.name))} overlap until ${fmtClock(nowMin + closes[openFx.length - 2])}.`;
  }
  // Sessions shut for the weekend: an overlap forecast would be misleading.
  if (fx.some((s) => !s.isOpen && s.minutesToChange > DAY)) return null;

  const activeAt = (t) => fx.filter((s) => mod(t - s.start, DAY) < s.duration);
  for (let dt = 5; dt < DAY; dt += 5) {
    const active = activeAt(nowMin + dt);
    if (active.length >= 2) return `Next overlap: ${listNames(active.map((s) => s.name))} at ${fmtClock(nowMin + dt)}.`;
  }
  return null;
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/* ---------------------------------- Dial ---------------------------------- */

const SIZE = 224;
const C = SIZE / 2;
const RING_WIDTH = 7;
const RINGS = [84, 75, 66, 57, 48];
const toAngle = (min) => (min / DAY) * 360 - 90; // midnight at 12 o'clock
const point = (r, deg) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)];

function arc(r, start, duration) {
  const [x0, y0] = point(r, toAngle(start));
  const [x1, y1] = point(r, toAngle(start + duration));
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${duration > DAY / 2 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function Dial({ states, nowMin, timeLabel, tzLabel, focus }) {
  const [hx, hy] = point(92, toAngle(nowMin));
  const [hx0, hy0] = point(40, toAngle(nowMin));

  return (
    <div className="relative h-[216px] w-[216px] shrink-0">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" aria-hidden="true">
        <circle cx={C} cy={C} r={96} className="fill-surface stroke-slate-800" />

        {Array.from({ length: 24 }, (_, h) => {
          const deg = toAngle(h * 60);
          const quarter = h % 6 === 0;
          const [x0, y0] = point(quarter ? 89 : 91, deg);
          const [x1, y1] = point(94, deg);
          const [lx, ly] = point(105, deg);
          return (
            <g key={h}>
              <line x1={x0} y1={y0} x2={x1} y2={y1} className={quarter ? 'stroke-slate-500' : 'stroke-slate-700'} strokeWidth={1} />
              {quarter && <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontSize="10" className="fill-slate-500">{String(h).padStart(2, '0')}</text>}
            </g>
          );
        })}

        {states.map((s, i) => {
          const dimmed = focus && focus !== s.id;
          return (
            <g key={s.id} style={{ opacity: dimmed ? 0.25 : 1, transition: 'opacity 150ms' }}>
              <circle cx={C} cy={C} r={RINGS[i]} fill="none" className="stroke-slate-800/70" strokeWidth={RING_WIDTH} />
              <path d={arc(RINGS[i], s.start, s.duration)} fill="none" stroke={s.color} strokeWidth={RING_WIDTH} strokeOpacity={s.isOpen ? 1 : 0.3} />
            </g>
          );
        })}

        <line x1={hx0} y1={hy0} x2={hx} y2={hy} className="stroke-slate-200" strokeWidth={1.5} strokeLinecap="round" />
      </svg>


      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold tabular-nums text-slate-100">{timeLabel}</span>
        <span className="text-[11px] text-slate-500">{tzLabel}</span>
      </div>
    </div>
  );
}

/* -------------------------------- Component ------------------------------- */

/** `compact`: one column, no outer frame (for the floating widget's panel). */
export default function MarketSessionsClock({ className, compact = false }) {
  const now = useNow(1000);
  const [focus, setFocus] = useState(null);
  const states = useMemo(() => sessionStates(now), [now]);

  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const tzLabel = new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(now).find((p) => p.type === 'timeZoneName')?.value ?? 'Local time';

  const open = states.filter((s) => s.isOpen);
  const status = open.length === 0
    ? 'All markets are closed'
    : `${listNames(open.map((s) => s.name))} ${open.length === 1 ? 'is' : 'are'} open`;
  const overlap = overlapSummary(states, nowMin);

  return (
    <section className={cn('w-full', !compact && 'border-t border-slate-800 pt-4 sm:rounded-xl sm:border sm:bg-surface sm:p-4 xl:w-[520px]', className)} aria-label="Market sessions">
      <header className={cn('mb-4 flex items-start justify-between gap-3', compact && 'pr-7')}>
        <div>
          <h2 className="text-sm font-medium text-slate-100">Market sessions</h2>
          <p className="mt-0.5 text-xs text-slate-400" aria-live="polite">{status}</p>
        </div>
        <span className="shrink-0 text-xs text-slate-500">Times in {tzLabel}</span>
      </header>

      <div className={cn('flex flex-col items-center gap-5', !compact && 'sm:flex-row sm:items-center')}>
        <Dial states={states} nowMin={nowMin} timeLabel={timeLabel} tzLabel={tzLabel} focus={focus} />

        <ul className="w-full divide-y divide-slate-800/70">
          {states.map((s) => (
            <li
              key={s.id}
              onMouseEnter={() => setFocus(s.id)}
              onMouseLeave={() => setFocus(null)}
              className="flex items-center gap-3 py-2 first:pt-0 last:pb-0"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-slate-200">{s.name}</p>
                <p className="text-xs tabular-nums text-slate-500">{fmtClock(s.start)} – {fmtClock(s.end)}</p>
              </div>
              <div className="text-right">
                <span className={cn(
                  'inline-block rounded px-1.5 py-0.5 text-[11px] font-medium',
                  s.isOpen ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400',
                )}>
                  {s.isOpen ? 'Open' : 'Closed'}
                </span>
                <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                  {s.isOpen ? 'Closes' : 'Opens'} in {fmtDuration(s.minutesToChange)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {overlap && <p className="mt-4 border-t border-slate-800/70 pt-3 text-xs text-slate-400">{overlap}</p>}
    </section>
  );
}
