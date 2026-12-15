import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs) => twMerge(clsx(inputs));

export const fmtKES = (n, { compact = false, sign = false, dp = 2 } = {}) => {
  if (n == null || Number.isNaN(n)) return '—';
  const s = sign && n > 0 ? '+' : '';
  if (compact) {
    const a = Math.abs(n);
    if (a >= 1e12) return `${s}${(n / 1e12).toFixed(2)}T`;
    if (a >= 1e9) return `${s}${(n / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${s}${(n / 1e6).toFixed(2)}M`;
    if (a >= 1e3) return `${s}${(n / 1e3).toFixed(1)}K`;
  }
  return s + Number(n).toLocaleString('en-KE', { minimumFractionDigits: dp, maximumFractionDigits: dp });
};

/** US-dollar amount with the sign before the currency symbol: +$1,200 / -$300. */
export const usd = (n, { sign = false, dp = 2, compact = false } = {}) => {
  if (n == null || Number.isNaN(n)) return '—';
  const s = n < 0 ? '-' : sign && n > 0 ? '+' : '';
  return `${s}$${fmtKES(Math.abs(n), { dp, compact })}`;
};

export const fmtNum = (n, dp = 2) =>
  n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export const fmtPct = (n, dp = 2) => (n == null || Number.isNaN(n) ? '—' : `${n > 0 ? '+' : ''}${Number(n).toFixed(dp)}%`);

export const tone = (n) => (n > 0 ? 'text-emerald-400' : n < 0 ? 'text-rose-400' : 'text-slate-400');

export const fmtDate = (d, opts = { day: '2-digit', month: 'short' }) => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-GB', opts);
};

export const timeAgo = (d) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

// Dates and times in the user's own time zone. toISOString() is UTC, which in Nairobi (UTC+3)
// puts anything between midnight and 3 a.m. on the previous day.
const pad2 = (n) => String(n).padStart(2, '0');
/** YYYY-MM-DD for the local calendar day. */
export const localDateISO = (d = new Date()) => { if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d; const x = new Date(d); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
/** Value for <input type="datetime-local">: YYYY-MM-DDTHH:mm in local time. '' for empty or invalid input. */
export const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x.getTime()) ? '' : `${localDateISO(x)}T${pad2(x.getHours())}:${pad2(x.getMinutes())}`; };
export const todayISO = () => localDateISO();
export const daysAgoISO = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return localDateISO(d); };

/** Deterministic PRNG so generated history is stable across reloads. */
export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = (s) => [...String(s)].reduce((h, c) => (Math.imul(31, h) + c.charCodeAt(0)) | 0, 7);

export const initials = (name = '') =>
  String(name).split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'TR';

export const sum = (arr, f = (x) => x) => arr.reduce((a, b) => a + (Number(f(b)) || 0), 0);
export const avg = (arr, f) => (arr.length ? sum(arr, f) / arr.length : 0);
export const groupBy = (arr, f) =>
  arr.reduce((acc, x) => {
    const k = typeof f === 'function' ? f(x) : x[f];
    (acc[k] ||= []).push(x);
    return acc;
  }, {});
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const downloadFile = (filename, content, type = 'application/json') => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
};
