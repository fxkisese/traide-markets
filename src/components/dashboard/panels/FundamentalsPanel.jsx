import React, { useState } from 'react';
import FundamentalsPanelComponent from '../../terminal/FundamentalsPanel';

export default function FundamentalsPanel({ settings }) {
  const [symbol, setSymbol] = useState(settings?.symbol || '');
  return (
    <div className="space-y-2">
      <input
        value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())}
        placeholder="Enter symbol (e.g. AAPL)…"
        className="w-full px-2 py-1.5 bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-sm focus:outline-none focus:border-slate-600 placeholder-slate-700 font-mono"
      />
      {symbol && (
        <FundamentalsPanelComponent
          symbol={symbol}
          assetType={settings?.asset_type || 'stocks'}
        />
      )}
      {!symbol && <p className="text-[10px] text-slate-800 pt-2">Enter a symbol above to load data.</p>}
    </div>
  );
}