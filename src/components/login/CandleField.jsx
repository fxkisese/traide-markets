import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { cn } from '../../lib/utils';

/**
 * A decorative candlestick chart that scrolls along the bottom of the sign-in screen and reacts
 * to the person signing in:
 *   react('tick')  typing: a small push up
 *   react('down')  wrong password: a sharp red candle
 *   react('rally') signed in: a fast green run
 * It is a random walk, not market data, and it shows no symbols or prices.
 */
const STEP = 13; // px between candles
const BODY = 7; // candle body width
const UP = '34, 197, 94';
const DOWN = '239, 68, 68';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

export default forwardRef(function CandleField({ className }, ref) {
  const canvasRef = useRef(null);
  const api = useRef({ react: () => {} });
  useImperativeHandle(ref, () => ({ react: (kind) => api.current.react(kind) }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1;
    let candles = [];
    let price = 100;
    let bias = 0.05; // drift per candle; positive = bullish
    let baseDur = 1000; // ms per candle
    let dur = baseDur;
    let started = performance.now();
    let lo = 90, hi = 110; // displayed range, eased toward the real one
    let raf = 0;
    let rallyUntil = 0;
    let prevFrame = performance.now();

    const newCandle = (o) => ({ o, h: o, l: o, c: o });
    const seed = (n) => {
      candles = [];
      let p = 100;
      for (let i = 0; i < n; i++) {
        const c = newCandle(p);
        for (let k = 0; k < 6; k++) { p += 0.06 + gauss() * 0.55; c.h = Math.max(c.h, p); c.l = Math.min(c.l, p); }
        c.c = p;
        candles.push(c);
      }
      price = p;
      candles.push(newCandle(price));
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const need = Math.ceil(w / STEP) + 4;
      if (candles.length < need) seed(need);
      const vals = candles.slice(-need).flatMap((c) => [c.h, c.l]);
      lo = Math.min(...vals); hi = Math.max(...vals);
      if (reduce) draw(0);
    };

    // dt: frames elapsed at 60 Hz, so 120 Hz screens move at the same speed.
    const tickForming = (dt) => {
      const c = candles.at(-1);
      price += bias * 0.16 * dt + gauss() * 0.22 * Math.sqrt(dt);
      c.c = price; c.h = Math.max(c.h, price); c.l = Math.min(c.l, price);
    };

    const draw = (offset) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const n = Math.ceil(w / STEP) + 3;
      const vis = candles.slice(-n);
      const vals = vis.flatMap((c) => [c.h, c.l]);
      const tlo = Math.min(...vals), thi = Math.max(...vals);
      lo += (tlo - lo) * 0.08; hi += (thi - hi) * 0.08;
      const pad = (hi - lo) * 0.18 + 0.5;
      const y = (v) => h - ((v - (lo - pad)) / (hi - lo + pad * 2)) * h * 0.92 - h * 0.04;
      const xOf = (i) => w - 28 - (vis.length - 1 - i) * STEP - offset;

      // Moving average, silver like the wordmark.
      ctx.beginPath();
      let started2 = false;
      vis.forEach((_, i) => {
        if (i < 8) return;
        const avg = vis.slice(i - 8, i + 1).reduce((s, c) => s + c.c, 0) / 9;
        const px = xOf(i), py = y(avg);
        if (!started2) { ctx.moveTo(px, py); started2 = true; } else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(214, 220, 218, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      vis.forEach((c, i) => {
        const up = c.c >= c.o;
        const last = i === vis.length - 1;
        const rgb = up ? UP : DOWN;
        const alpha = last ? 0.95 : 0.32 + (i / vis.length) * 0.4;
        const cx = xOf(i);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.8})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, y(c.h)); ctx.lineTo(cx, y(c.l)); ctx.stroke();
        const top = y(Math.max(c.o, c.c));
        const bh = Math.max(1.5, Math.abs(y(c.o) - y(c.c)));
        if (last) { ctx.shadowColor = `rgba(${rgb}, 0.9)`; ctx.shadowBlur = 14; }
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.fillRect(cx - BODY / 2, top, BODY, bh);
        ctx.shadowBlur = 0;
      });

      // Live price line and dot on the forming candle.
      const lastY = y(candles.at(-1).c);
      const up = candles.at(-1).c >= candles.at(-1).o;
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = `rgba(${up ? UP : DOWN}, 0.35)`;
      ctx.beginPath(); ctx.moveTo(0, lastY); ctx.lineTo(w, lastY); ctx.stroke();
      ctx.setLineDash([]);
    };

    const frame = (now) => {
      if (now > rallyUntil && dur !== baseDur) dur = baseDur;
      const dt = Math.min(4, (now - prevFrame) / 16.67);
      prevFrame = now;
      bias += (0.05 - bias) * (now < rallyUntil ? 0 : 0.012 * dt); // drifts back to a gentle uptrend
      let t = (now - started) / dur;
      while (t >= 1) {
        candles.push(newCandle(price));
        if (candles.length > 400) candles.splice(0, candles.length - 400);
        started += dur;
        t = (now - started) / dur;
      }
      tickForming(dt);
      draw(t * STEP);
      raf = requestAnimationFrame(frame);
    };

    api.current.react = (kind) => {
      if (reduce) return;
      if (kind === 'tick') { bias = Math.min(bias + 0.22, 1.4); price += 0.12; }
      if (kind === 'down') {
        bias = -1.6;
        const c = candles.at(-1);
        price -= (hi - lo) * 0.12 + 1;
        c.c = price; c.l = Math.min(c.l, price);
      }
      if (kind === 'rally') { bias = 3.2; dur = 260; rallyUntil = performance.now() + 2600; }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={canvasRef} className={cn('login-candles', className)} aria-hidden="true" />;
});
