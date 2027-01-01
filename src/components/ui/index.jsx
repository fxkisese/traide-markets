import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowUpRight, ArrowDownRight, Loader2 } from 'lucide-react';
import { cn, fmtPct, initials } from '../../lib/utils';

/* ---------------------------------- Card ---------------------------------- */
export const Card = ({ className, children, hover, glow, ...p }) => (
  <div className={cn('card glass-top', hover && 'card-hover', glow && 'shadow-glow', className)} {...p}>{children}</div>
);

// eslint-disable-next-line no-unused-vars
export const CardHeader = ({ title, label, icon: Icon, iconTone, actions, className, children }) => (
  <div className={cn('flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3', className)}>
    <div className="flex min-w-0 items-center gap-2.5">
      {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-500" />}
      <div className="min-w-0">
        {title && <h3 className="truncate text-sm font-semibold text-slate-100">{title}</h3>}
        {label && <p className={cn('truncate text-xs text-slate-500', title && 'mt-0.5')}>{label}</p>}
        {children}
      </div>
    </div>
    {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
  </div>
);

/* --------------------------------- Button --------------------------------- */
const BTN = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover',
  secondary: 'border border-slate-700 bg-surface text-slate-100 hover:bg-slate-900',
  ghost: 'text-slate-300 hover:bg-slate-900 hover:text-slate-100',
  outline: 'border border-slate-700 bg-transparent text-slate-100 hover:bg-slate-900',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  subtle: 'bg-slate-900 text-slate-100 hover:bg-slate-800',
};
const SIZES = { xs: 'h-7 px-2.5 text-xs gap-1.5', sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-9 px-4 text-[13px] gap-2', lg: 'h-11 px-5 text-sm gap-2', icon: 'h-8 w-8 justify-center' };

export const Button = forwardRef(({ variant = 'secondary', size = 'md', className, loading, icon: Icon, children, ...p }, ref) => (
  <button
    ref={ref}
    className={cn('inline-flex select-none items-center justify-center rounded-lg font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50', BTN[variant], SIZES[size], className)}
    disabled={loading || p.disabled}
    {...p}
  >
    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
    {children}
  </button>
));
Button.displayName = 'Button';

/* ---------------------------------- Badge --------------------------------- */
const BADGE = {
  blue: 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  rose: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  purple: 'border-purple-500/25 bg-purple-500/10 text-purple-300',
  cyan: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
  slate: 'border-slate-800 bg-slate-900 text-slate-400',
};
export const Badge = ({ tone = 'slate', className, children, dot }) => (
  <span className={cn('chip', BADGE[tone], className)}>
    {dot && <span className={cn('h-1.5 w-1.5 rounded-full bg-current', false)} />}
    {children}
  </span>
);

/* ---------------------------------- Inputs -------------------------------- */
export const Input = forwardRef(({ className, ...p }, ref) => <input ref={ref} className={cn('input', className)} {...p} />);
Input.displayName = 'Input';
export const Textarea = forwardRef(({ className, ...p }, ref) => <textarea ref={ref} className={cn('input min-h-[80px] resize-y', className)} {...p} />);
Textarea.displayName = 'Textarea';
export const Select = ({ className, options = [], ...p }) => (
  <select className={cn('input cursor-pointer appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2712%27%20height=%2712%27%20viewBox=%270%200%2024%2024%27%20fill=%27none%27%20stroke=%27%2364748b%27%20stroke-width=%272%27%3E%3Cpath%20d=%27m6%209%206%206%206-6%27/%3E%3C/svg%3E")] bg-[right_10px_center] bg-no-repeat pr-8', className)} {...p}>
    {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
);
export const Field = ({ label, hint, children, className }) => (
  <label className={cn('block', className)}>
    <span className="mb-1.5 block text-xs font-medium text-slate-300">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-2xs text-slate-500">{hint}</span>}
  </label>
);
export const Switch = ({ checked, onChange, label }) => (
  <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2">
    <span className={cn('relative h-5 w-9 rounded-full border transition', checked ? 'border-primary bg-primary' : 'border-slate-700 bg-slate-800')}>
      <span className={cn('absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all', checked ? 'left-[18px] bg-primary-fg' : 'left-0.5 bg-white shadow-sm')} />
    </span>
    {label && <span className="text-xs text-slate-300">{label}</span>}
  </button>
);

/* ---------------------------------- Tabs ---------------------------------- */
export function Tabs({ tabs, value, onChange, className, size = 'md', ...rest }) {
  return (
    <div role="tablist" {...rest} className={cn('inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-slate-900 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}>
      {tabs.map((t) => {
        const v = typeof t === 'string' ? t : t.value;
        const Icon = t.icon;
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={typeof t !== 'string' && !t.label ? (t.ariaLabel || v) : undefined}
            onClick={() => onChange(v)}
            className={cn(
              'relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
              active ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200'
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {typeof t === 'string' ? t : t.label}
            {t.count != null && <span className="num rounded bg-slate-800 px-1 text-2xs text-slate-400">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Dialog --------------------------------- */
export function Dialog({ open, onClose, title, subtitle, icon: Icon, children, footer, size = 'md', className, bodyClassName, headerClassName, footerClassName }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  // Keyboard and screen-reader users land in the dialog, and return to what opened it on close.
  const panel = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    if (panel.current && !panel.current.contains(document.activeElement)) panel.current.focus({ preventScroll: true });
    return () => { if (before instanceof HTMLElement && document.contains(before)) before.focus({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  // full: the whole screen on phones (editors), a large window from sm up.
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl', full: 'h-[100dvh] max-h-none rounded-none sm:h-auto sm:max-h-[92dvh] max-w-5xl' }[size];
  // Rendered on <body> so the sticky header (and its price ticker) can never sit on top of it.
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 animate-fadeUp bg-black/40" onClick={onClose} />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn('sheet card relative flex max-h-[92vh] max-h-[92dvh] w-full flex-col overflow-hidden rounded-b-none bg-surface shadow-pop outline-none sm:animate-fadeUp sm:rounded-xl', w, className)}>
        <div className="sheet-grabber" aria-hidden="true" />
        <div className={cn('flex items-start justify-between gap-4 border-b border-slate-800/80 px-4 py-3.5 sm:px-5 sm:py-4', headerClassName)}>
          <div className="flex items-center gap-3">
            {Icon && <Icon className="h-5 w-5 text-slate-400" />}
            <div>
              <h2 id={titleId} className="text-[15px] font-semibold text-slate-50">{title}</h2>
              {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} className="-m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-800 hover:text-slate-200 sm:m-0 sm:h-auto sm:w-auto sm:rounded-lg sm:p-1.5" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5', bodyClassName)}>{children}</div>
        {footer && <div className={cn('flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-800 bg-slate-900 px-4 py-3 sm:px-5', footerClassName)}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------- Sparkline ------------------------------- */
export function Sparkline({ data = [], width = 80, height = 24, className, positive, fill = true, strokeWidth = 1.5 }) {
  const id = useId().replace(/:/g, '');
  if (data.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 2 - ((v - min) / range) * (height - 4)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const up = positive ?? data.at(-1) >= data[0];
  const c = up ? '#059669' : '#e11d48';
  return (
    <svg width={width} height={height} className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`sg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity=".12" />
          <stop offset="100%" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={`${d}L${width},${height}L0,${height}Z`} fill={`url(#sg${id})`} />}
      <path d={d} fill="none" stroke={c} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="1.8" fill={c} />
    </svg>
  );
}

/* ---------------------------------- Delta --------------------------------- */
export const Delta = ({ value, className, icon = true, suffix = '%', dp = 2 }) => {
  const up = value > 0, down = value < 0;
  return (
    <span className={cn('num inline-flex items-center gap-0.5 text-xs font-medium', up ? 'text-emerald-400' : down ? 'text-rose-400' : 'text-slate-500', className)}>
      {icon && (up ? <ArrowUpRight className="h-3 w-3" /> : down ? <ArrowDownRight className="h-3 w-3" /> : null)}
      {suffix === '%' ? fmtPct(value, dp) : `${up ? '+' : ''}${value?.toFixed(dp)}${suffix}`}
    </span>
  );
};

/* ---------------------------------- Stat ---------------------------------- */
export function Stat({ label, value, sub, delta, icon: Icon, tone = 'blue', spark, className, valueClass }) {
  return (
    <Card className={cn('group overflow-hidden p-3.5 sm:p-4', className)}>
      <div className="flex items-start justify-between">
        <p className="label">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-slate-600" />}
      </div>
      <p className={cn('num mt-2.5 truncate text-[22px] font-semibold leading-none tracking-tight text-slate-100 sm:mt-3 sm:text-2xl', valueClass)}>{value}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
          {delta != null && <Delta value={delta} />}
          {sub && <span className="truncate">{sub}</span>}
        </div>
        {spark && <Sparkline data={spark} width={72} height={22} className="hidden shrink-0 sm:block" />}
      </div>
    </Card>
  );
}

/* --------------------------------- Progress ------------------------------- */
export const Progress = ({ value, max = 100, tone = 'blue', className, height = 'h-1.5', label }) => {
  const c = { blue: 'bg-primary', emerald: 'bg-emerald-600', rose: 'bg-rose-600', amber: 'bg-amber-500', purple: 'bg-primary', cyan: 'bg-primary' }[tone] || 'bg-primary';
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, Math.min(max, value))}
      className={cn('w-full overflow-hidden rounded-full bg-slate-800', height, className)}>
      <div className={cn('h-full rounded-full transition-all duration-500', c)} style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
    </div>
  );
};

export function ScoreRing({ value = 0, size = 120, stroke = 9, label, sublabel, tone }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const auto = value >= 75 ? '#059669' : value >= 55 ? '#171717' : value >= 40 ? '#d97706' : '#e11d48';
  const color = tone || auto;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(value), 50); return () => clearTimeout(t); }, [value]);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} className="stroke-slate-800" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (shown / 100) * c}
          style={{ transition: 'stroke-dashoffset .8s ease-out' }} />
      </svg>
      <div className="absolute text-center">
        <p className="num font-semibold leading-none text-slate-100" style={{ fontSize: size / 4.2 }}>{Math.round(value)}</p>
        {label && <p className="mt-1 text-xs text-slate-500">{label}</p>}
        {sublabel && <p className="text-xs font-medium" style={{ color }}>{sublabel}</p>}
      </div>
    </div>
  );
}

/* -------------------------------- PageHeader ------------------------------ */
export const PageHeader = ({ icon: Icon, title, subtitle, eyebrow, actions, tone = 'blue' }) => {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
        {Icon && (
          <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-800 bg-surface sm:grid">
            <Icon className="h-5 w-5 text-slate-300" />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="mb-0.5 text-xs font-medium text-slate-500">{eyebrow}</p>}
          <h1 className="page-title text-2xl font-semibold tracking-tight text-slate-100">{title}</h1>
          {subtitle && <p className="mt-1 text-[13px] leading-snug text-slate-500 sm:text-sm">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 [&>a]:flex-1 [&>button]:flex-1 sm:[&>a]:flex-none sm:[&>button]:flex-none">{actions}</div>}
    </div>
  );
};

/* ---------------------------------- Misc ---------------------------------- */
export const Empty = ({ icon: Icon, title, body, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    {Icon && <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-slate-900"><Icon className="h-5 w-5 text-slate-500" /></span>}
    <p className="text-sm font-medium text-slate-300">{title}</p>
    {body && <p className="mt-1 max-w-sm text-xs text-slate-500">{body}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton = ({ className }) => <div className={cn('shimmer rounded-lg', className)} />;

// eslint-disable-next-line no-unused-vars
export const Avatar = ({ name, src, size = 32, gradient, className, ring }) => (
  <span className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-slate-300 font-medium text-slate-950', ring && 'ring-2 ring-surface', className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
    {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initials(name)}
  </span>
);

export const Segmented = ({ options, value, onChange, className, ariaLabel, ...rest }) => (
  <div role="group" aria-label={ariaLabel} {...rest} className={cn('inline-flex rounded-lg bg-slate-900 p-0.5', className)}>
    {options.map((o) => {
      const v = typeof o === 'string' ? o : o.value;
      return (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={cn('whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors', v === value ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200')}>
          {typeof o === 'string' ? o : o.label}
        </button>
      );
    })}
  </div>
);

/** Minimal markdown: **bold**, bullet lists, numbered lists, paragraphs. */
export function Markdown({ text = '', className }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
  return (
    <div className={cn('prose-coach text-[13px] leading-relaxed text-slate-300', className)}>
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*(-|\d+\.)\s/.test(l) || /^\s{2,}/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0]);
          const items = [];
          lines.forEach((l) => (/^\s*(-|\d+\.)\s/.test(l) ? items.push(l.replace(/^\s*(-|\d+\.)\s/, '')) : (items[items.length - 1] += `\n${l.trim()}`)));
          const L = ordered ? 'ol' : 'ul';
          return <L key={i} className={ordered ? 'mb-2 list-decimal space-y-1 pl-5' : undefined}>{items.map((it, j) => <li key={j} className="whitespace-pre-line">{inline(it)}</li>)}</L>;
        }
        return <p key={i} className="whitespace-pre-line">{lines.map((l, j) => <span key={j}>{inline(l)}{j < lines.length - 1 && <br />}</span>)}</p>;
      })}
    </div>
  );
}

export const ChartTooltip = ({ active, payload, label, formatter = (v) => v, labelFormatter = (l) => l }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-800 bg-surface px-3 py-2 shadow-pop">
      <p className="label mb-1">{labelFormatter(label)}</p>
      {payload.filter((p) => p.value != null).map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-xs">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke || p.fill }} />
          <span className="text-slate-400">{p.name}</span>
          <span className="num ml-auto pl-3 font-medium text-slate-100">{formatter(p.value, p.dataKey)}</span>
        </div>
      ))}
    </div>
  );
};

/** Flashes green/red when value changes direction. */
export function FlashNumber({ value, dir, children, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !dir) return;
    el.classList.remove('animate-flashUp', 'animate-flashDown');
    void el.offsetWidth;
    el.classList.add(dir > 0 ? 'animate-flashUp' : 'animate-flashDown');
  }, [value, dir]);
  return <span ref={ref} className={cn('rounded px-0.5', className)}>{children}</span>;
}
