import { useEffect, useRef } from 'react';

/**
 * TradingView's free Advanced Chart widget (tradingview.com/widget-docs), for when the app's own
 * prices for an instrument are delayed: TradingView's real-time chart of the same market, in an
 * iframe from TradingView. Its data, drawings and settings stay inside TradingView's frame; the
 * app's zones and pivots are only on the app's own chart.
 *
 * symbol: a TradingView symbol such as "OANDA:XAUUSD" (instruments.js `tv`); interval: '1' … '240', 'D', 'W', 'M'.
 */
const SCRIPT = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';

const browserZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Etc/UTC'; } catch { return 'Etc/UTC'; }
};

/** The colour behind an element (the card it sits on), as #rrggbb: the widget cannot be transparent. */
function backdrop(el, dark) {
  const hex = (...v) => `#${v.map((x) => Math.round(Number(x)).toString(16).padStart(2, '0')).join('')}`;
  for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
    const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (m && (m[4] == null || Number(m[4]) > 0.9)) return hex(m[1], m[2], m[3]);
  }
  return dark ? '#111111' : '#ffffff';
}

export default function TradingViewChart({ symbol, dark = true, height = 360, interval = 'D' }) {
  const box = useRef(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !symbol) return undefined;
    el.innerHTML = '';
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    widget.style.height = '100%';
    widget.style.width = '100%';
    el.appendChild(widget);
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: browserZone(),
      theme: dark ? 'dark' : 'light',
      style: '1',
      locale: 'en',
      backgroundColor: backdrop(el, dark),
      gridColor: dark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
      allow_symbol_change: false,
      hide_side_toolbar: false, // TradingView's own drawing tools
      withdateranges: true,
      save_image: false,
      calendar: false,
      support_host: 'https://www.tradingview.com',
    });
    el.appendChild(script);
    return () => { el.innerHTML = ''; };
  }, [symbol, dark, interval]);

  return (
    <div style={{ height }} className="flex flex-col">
      <div ref={box} className="tradingview-widget-container min-h-0 flex-1" />
      <div className="pt-1 text-right text-[10px] text-slate-500">
        <a href={`https://www.tradingview.com/symbols/${encodeURIComponent(symbol.replace(':', '-'))}/`} rel="noopener nofollow noreferrer" target="_blank" className="hover:text-slate-300">
          {symbol} chart by TradingView
        </a>
      </div>
    </div>
  );
}
