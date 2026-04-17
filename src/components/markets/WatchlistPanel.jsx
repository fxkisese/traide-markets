import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown, Plus } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const DEFAULT_INSTRUMENTS = [
  { sym: 'AAPL', name: 'Apple Inc.', type: 'Equity' },
  { sym: 'NVDA', name: 'NVIDIA Corp.', type: 'Equity' },
  { sym: 'TSLA', name: 'Tesla Inc.', type: 'Equity' },
  { sym: 'EURUSD', name: 'Euro / US Dollar', type: 'Forex' },
  { sym: 'GBPUSD', name: 'British Pound / USD', type: 'Forex' },
  { sym: 'USDJPY', name: 'US Dollar / Yen', type: 'Forex' },
  { sym: 'XAUUSD', name: 'Gold Spot', type: 'Commodity' },
  { sym: 'USOIL', name: 'WTI Crude Oil', type: 'Commodity' },
];

export default function WatchlistPanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['watchlist-prices'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `Return current market data for these instruments as of ${new Date().toISOString().split('T')[0]}:
${DEFAULT_INSTRUMENTS.map(i => i.sym).join(', ')}

For each:
- sym: symbol
- price: current price (formatted string)
- change_abs: absolute daily change
- change_pct: % daily change (number)
- direction: "up" or "down"
- volume_note: optional brief volume/activity note

Use current market knowledge. Format prices appropriately per asset class.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            instruments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sym: { type: 'string' },
                  price: { type: 'string' },
                  change_abs: { type: 'string' },
                  change_pct: { type: 'number' },
                  direction: { type: 'string' },
                  volume_note: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res.instruments || [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  const instruments = data || [];

  const getInstrumentData = (sym) => instruments.find(i => i.sym === sym);

  return (
    <IntegrationGate error={error}>
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800/60">
          <span className="text-[10px] font-semibold text-white uppercase tracking-widest">You May Be Interested In</span>
          <button className="text-[9px] text-slate-600 hover:text-slate-400 flex items-center gap-1 transition-colors">
            <Plus className="w-3 h-3" /> Add
          </button>
        </div>
        <div className="divide-y divide-slate-800/40">
          {DEFAULT_INSTRUMENTS.map((inst) => {
            const d = getInstrumentData(inst.sym);
            const isUp = d ? d.direction === 'up' : null;
            return (
              <div key={inst.sym} className="flex items-center justify-between px-5 py-2.5 hover:bg-slate-800/20 transition-colors group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-sm bg-slate-800/60 border border-slate-800 flex items-center justify-center flex-shrink-0">
                    <span className="text-[8px] font-bold text-slate-400">{inst.sym.slice(0, 2)}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-white">{inst.sym}</span>
                      <span className="text-[8px] px-1.5 py-0.5 bg-slate-800/60 text-slate-600 rounded-sm">{inst.type}</span>
                    </div>
                    <div className="text-[9px] text-slate-600 truncate">{inst.name}</div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  {isLoading || !d ? (
                    <div className="space-y-1 animate-pulse">
                      <div className="h-2.5 w-14 bg-slate-800 rounded ml-auto" />
                      <div className="h-2 w-10 bg-slate-800/60 rounded ml-auto" />
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] font-mono font-semibold text-white">{d.price}</div>
                      <div className={`flex items-center gap-1 justify-end text-[9px] font-mono ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                        {d.change_pct > 0 ? '+' : ''}{d.change_pct?.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </IntegrationGate>
  );
}