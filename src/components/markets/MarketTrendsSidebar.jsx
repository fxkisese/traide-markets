import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const TREND_TABS = ['Indexes', 'Most Active', 'Gainers', 'Losers', 'Forex', 'Crypto', 'Commodities'];

export default function MarketTrendsSidebar() {
  const [activeTab, setActiveTab] = useState('Indexes');

  const { data, isLoading, error } = useQuery({
    queryKey: ['market-trends', activeTab],
    queryFn: async () => {
      const descMap = {
        'Indexes': 'major global stock market indexes (S&P 500, Nasdaq, Dow, FTSE, DAX, Nikkei, Hang Seng)',
        'Most Active': 'most actively traded US stocks by volume today',
        'Gainers': 'top US stock market gainers by % today',
        'Losers': 'top US stock market losers by % today',
        'Forex': 'major forex pairs (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCHF, USDCAD)',
        'Crypto': 'top cryptocurrency prices (BTC, ETH, SOL, BNB, XRP)',
        'Commodities': 'key commodity prices (Gold, Silver, WTI, Brent, Copper, Natural Gas)',
      };

      const res = await InvokeLLM({
        prompt: `Current market data for: ${descMap[activeTab]}

Date: ${new Date().toISOString().split('T')[0]}

Return 8 items. For each:
- sym: ticker/symbol
- name: short display name
- price: formatted price string
- change_pct: % change today (number, positive = up)
- direction: "up" or "down"

Ordered by relevance for the category. Be accurate.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sym: { type: 'string' },
                  name: { type: 'string' },
                  price: { type: 'string' },
                  change_pct: { type: 'number' },
                  direction: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res.items || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const items = data || [];

  return (
    <IntegrationGate error={error}>
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="px-4 pt-3 pb-2 border-b border-slate-800/60">
          <span className="text-[10px] font-semibold text-white uppercase tracking-widest">Market Trends</span>
        </div>
        <div className="flex overflow-x-auto border-b border-slate-800/60 px-2 gap-0">
          {TREND_TABS.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-3 py-2 text-[9px] whitespace-nowrap border-b-2 transition-all flex-shrink-0 ${
                activeTab === tab ? 'border-blue-500 text-white' : 'border-transparent text-slate-600 hover:text-slate-400'
              }`}>
              {tab}
            </button>
          ))}
        </div>
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[0,1,2,3,4,5].map(i => (
              <div key={i} className="flex justify-between animate-pulse">
                <div className="h-2.5 bg-slate-800 rounded w-1/2" />
                <div className="h-2.5 bg-slate-800/60 rounded w-1/4" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/30">
            {items.map((item, i) => {
              const isUp = item.direction === 'up';
              return (
                <div key={i} className="flex items-center justify-between px-4 py-2.5 hover:bg-slate-800/10 transition-colors">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold text-white font-mono">{item.sym}</div>
                    <div className="text-[8px] text-slate-600 truncate">{item.name}</div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <div className="text-[10px] font-mono text-white">{item.price}</div>
                    <div className={`text-[9px] font-mono flex items-center justify-end gap-0.5 ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                      {item.change_pct > 0 ? '+' : ''}{item.change_pct?.toFixed(2)}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </IntegrationGate>
  );
}