import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { Search, Loader2 } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const QUICK_CATEGORIES = ['Indices', 'Forex', 'Commodities', 'Crypto', 'Equities', 'Bonds'];
const RECENT = ['EURUSD', 'SPX', 'GOLD', 'BTC', 'NQ'];

export default function MarketSearchBar() {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const handleSearch = async (q) => {
    setSearchError(null);
    if (!q || q.length < 2) return;
    setSearching(true);
    try {
      const res = await InvokeLLM({
        prompt: `Financial asset lookup: "${q}"

Return data for this asset/ticker/symbol:
- name: full asset name
- sym: ticker symbol
- price: current price (string, formatted)
- change_pct: daily % change (number)
- direction: "up" or "down"
- description: 1-sentence description of the asset
- asset_type: one of (equity, forex, index, commodity, crypto, bond, etf)
- key_facts: array of 3 key facts relevant to a trader today

Be precise. If the input is ambiguous, return data for the most likely match.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            sym: { type: 'string' },
            price: { type: 'string' },
            change_pct: { type: 'number' },
            direction: { type: 'string' },
            description: { type: 'string' },
            asset_type: { type: 'string' },
            key_facts: { type: 'array', items: { type: 'string' } }
          }
        }
      });
      setSearchResult(res);
    } catch (err) {
      setSearchError(err);
    }
    setSearching(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSearch(query);
    setFocused(false);
  };

  return (
    <IntegrationGate error={searchError}>
      <div className="relative">
        <form onSubmit={handleSubmit}>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 200)}
              placeholder="Search stocks, forex, commodities, indices, crypto, ETFs..."
              className="w-full pl-11 pr-4 py-3 bg-[#0d1117] border border-slate-800 rounded-sm text-sm text-white placeholder-slate-700 focus:outline-none focus:border-slate-600 transition-colors"
            />
            {searching && (
              <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 animate-spin" />
            )}
          </div>
        </form>
        {focused && !searchResult && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[#0d1117] border border-slate-800 rounded-sm z-20 shadow-xl">
            <div className="p-4">
              <div className="mb-3">
                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-2">Recent</div>
                <div className="flex flex-wrap gap-2">
                  {RECENT.map(r => (
                    <button key={r} onClick={() => { setQuery(r); handleSearch(r); setFocused(false); }}
                      className="text-[10px] px-2.5 py-1 bg-slate-800/60 text-slate-400 rounded-sm hover:bg-slate-700/60 transition-colors">
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-2">Categories</div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_CATEGORIES.map(c => (
                    <button key={c} onClick={() => { setQuery(c); handleSearch(c); setFocused(false); }}
                      className="text-[10px] px-2.5 py-1 border border-slate-800 text-slate-500 rounded-sm hover:border-slate-700 transition-colors">
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {searchResult && (
          <div className="mt-3 p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[8px] px-2 py-0.5 bg-blue-900/30 text-blue-400 border border-blue-800/40 rounded-sm uppercase tracking-widest">
                    {searchResult.asset_type}
                  </span>
                  <span className="text-[9px] text-slate-600 font-mono">{searchResult.sym}</span>
                </div>
                <h3 className="text-sm font-semibold text-white">{searchResult.name}</h3>
                <p className="text-[10px] text-slate-600 mt-0.5">{searchResult.description}</p>
              </div>
              <div className="text-right">
                <div className="text-lg font-mono font-bold text-white">{searchResult.price}</div>
                <div className={`text-[11px] font-mono ${searchResult.direction === 'up' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {searchResult.change_pct > 0 ? '+' : ''}{searchResult.change_pct?.toFixed(2)}%
                </div>
              </div>
            </div>
            <div className="border-t border-slate-800/60 pt-3">
              <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Key Insights</div>
              <ul className="space-y-1">
                {searchResult.key_facts?.map((f, i) => (
                  <li key={i} className="text-[9px] text-slate-500 flex items-start gap-1.5">
                    <span className="text-blue-500/60">›</span>{f}
                  </li>
                ))}
              </ul>
            </div>
            <button onClick={() => setSearchResult(null)}
              className="mt-3 text-[9px] text-slate-600 hover:text-slate-400 transition-colors">
              Clear ×
            </button>
          </div>
        )}
      </div>
    </IntegrationGate>
  );
}