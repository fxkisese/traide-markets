/**
 * Things drawn behind the chart's series: supply / demand zones, and the shading between two lines
 * of an indicator (Bollinger bands, the Ichimoku cloud, RSI's 30–70 band).
 */

/** Supply/demand zones as full-width bands behind the candles. */
export class ZonesPrimitive {
  constructor() {
    this.zones = [];
    this.series = null;
    this.requestUpdate = null;
    this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: (target) => this.draw(target) }) }];
  }
  attached({ series, requestUpdate }) { this.series = series; this.requestUpdate = requestUpdate; }
  detached() { this.series = null; this.requestUpdate = null; }
  paneViews() { return this.views; }
  set(zones) { this.zones = zones; this.requestUpdate?.(); }
  draw(target) {
    const s = this.series;
    if (!s || !this.zones.length) return;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      for (const z of this.zones) {
        const top = s.priceToCoordinate(z.price_high);
        const bottom = s.priceToCoordinate(z.price_low);
        if (top == null || bottom == null) continue;
        const rgb = z.type === 'demand' ? '16, 185, 129' : '244, 63, 94';
        ctx.fillStyle = `rgba(${rgb}, 0.07)`;
        ctx.fillRect(0, top, mediaSize.width, bottom - top);
        ctx.strokeStyle = `rgba(${rgb}, 0.35)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, Math.round(top) + 0.5); ctx.lineTo(mediaSize.width, Math.round(top) + 0.5);
        ctx.moveTo(0, Math.round(bottom) - 0.5); ctx.lineTo(mediaSize.width, Math.round(bottom) - 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }
}

/**
 * Shading between a and b: arrays of values by bar index (the chart's logical index), or fixed
 * levels. With `up` / `down` colours the shade changes colour where the lines cross (Ichimoku).
 */
export class BandFill {
  constructor(chart, { color, up, down }) {
    this.chart = chart;
    this.color = color;
    this.up = up;
    this.down = down;
    this.a = null;
    this.b = null;
    this.series = null;
    this.requestUpdate = null;
    this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: (target) => this.draw(target) }) }];
  }
  attached({ series, requestUpdate }) { this.series = series; this.requestUpdate = requestUpdate; }
  detached() { this.series = null; this.requestUpdate = null; }
  paneViews() { return this.views; }
  set(a, b) { this.a = a; this.b = b; this.requestUpdate?.(); }
  draw(target) {
    const s = this.series;
    const { a, b } = this;
    if (!s || a == null || b == null) return;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      if (typeof a === 'number' && typeof b === 'number') {
        const ya = s.priceToCoordinate(a);
        const yb = s.priceToCoordinate(b);
        if (ya == null || yb == null) return;
        ctx.fillStyle = this.color;
        ctx.fillRect(0, Math.min(ya, yb), mediaSize.width, Math.abs(yb - ya));
        return;
      }
      const ts = this.chart.timeScale();
      const range = ts.getVisibleLogicalRange();
      if (!range) return;
      const from = Math.max(0, Math.floor(range.from) - 1);
      const to = Math.min(Math.max(a.length, b.length) - 1, Math.ceil(range.to) + 1);
      const two = !!(this.up && this.down);
      const paths = { up: new Path2D(), down: new Path2D() };
      let any = false;
      for (let i = from; i < to; i++) {
        const a0 = a[i]; const a1 = a[i + 1]; const b0 = b[i]; const b1 = b[i + 1];
        if (a0 == null || a1 == null || b0 == null || b1 == null) continue;
        const x0 = ts.logicalToCoordinate(i);
        const x1 = ts.logicalToCoordinate(i + 1);
        const ya0 = s.priceToCoordinate(a0); const ya1 = s.priceToCoordinate(a1);
        const yb0 = s.priceToCoordinate(b0); const yb1 = s.priceToCoordinate(b1);
        if ([x0, x1, ya0, ya1, yb0, yb1].some((v) => v == null)) continue;
        const p = two && a0 + a1 < b0 + b1 ? paths.down : paths.up;
        p.moveTo(x0, ya0); p.lineTo(x1, ya1); p.lineTo(x1, yb1); p.lineTo(x0, yb0); p.closePath();
        any = true;
      }
      if (!any) return;
      ctx.fillStyle = two ? this.up : this.color;
      ctx.fill(paths.up);
      if (two) { ctx.fillStyle = this.down; ctx.fill(paths.down); }
    });
  }
}
