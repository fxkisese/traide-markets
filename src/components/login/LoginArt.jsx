import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';

export const ART_SRC = '/brand/traide-art.webp';

/**
 * The TRAIDE Markets artwork, made interactive:
 *  - a dim copy of the art, with a brighter copy shown through a spotlight that follows the
 *    pointer (or sweeps across the logo by itself when idle and on touch screens),
 *  - parallax: the art drifts slightly against the pointer / phone tilt, for depth,
 *  - a green glow behind the arrow that grows with `energy` (0..1; the sign-in form raises it).
 * Everything is driven by CSS variables written in one animation frame loop: no React re-renders.
 */
export default function LoginArt({ energy = 0, className }) {
  const box = useRef(null);

  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let tx = 0.5, ty = 0.5, x = 0.5, y = 0.5; // parallax: target and current, 0..1 across the screen
    let sx = 0.5, sy = 0.45, cx = 0.5, cy = 0.45; // spotlight: target and current, 0..1 across the art
    let lastPointer = 0;
    let raf = 0;
    const t0 = performance.now();

    const onMove = (e) => {
      tx = e.clientX / window.innerWidth;
      ty = e.clientY / window.innerHeight;
      const r = el.getBoundingClientRect();
      sx = (e.clientX - r.left) / r.width;
      sy = (e.clientY - r.top) / r.height;
      lastPointer = performance.now();
    };
    // Android sends tilt without asking; iOS needs a permission prompt, so it simply gets the sweep.
    const onTilt = (e) => {
      if (e.gamma == null || e.beta == null) return;
      tx = 0.5 + Math.max(-25, Math.min(25, e.gamma)) / 50;
      ty = 0.5 + Math.max(-25, Math.min(25, e.beta - 40)) / 50;
    };
    const frame = (now) => {
      if (now - lastPointer > 3000) {
        // Idle: the light drifts over the bull, the bear and the wordmark.
        const k = (now - t0) / 1000;
        sx = 0.5 + Math.sin(k * 0.42) * 0.3;
        sy = 0.48 + Math.sin(k * 0.84 + 1.2) * 0.17;
      }
      x += (tx - x) * 0.05;
      y += (ty - y) * 0.05;
      cx += (sx - cx) * 0.07;
      cy += (sy - cy) * 0.07;
      el.style.setProperty('--px', (x - 0.5).toFixed(4));
      el.style.setProperty('--py', (y - 0.5).toFixed(4));
      el.style.setProperty('--sx', `${(cx * 100).toFixed(2)}%`);
      el.style.setProperty('--sy', `${(cy * 100).toFixed(2)}%`);
      raf = requestAnimationFrame(frame);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('deviceorientation', onTilt);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, []);

  return (
    <div ref={box} className={cn('login-art', className)} style={{ '--energy': energy }} aria-hidden="true">
      <div className="login-art-glow" />
      <img src={ART_SRC} alt="" className="login-art-img login-art-base" draggable={false} decoding="async" fetchpriority="high" />
      <img src={ART_SRC} alt="" className="login-art-img login-art-lit" draggable={false} decoding="async" />
    </div>
  );
}
