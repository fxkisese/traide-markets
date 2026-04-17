import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const MARKETS = [
  { sym: 'SPX', name: 'S&P 500', ref: '5,278' },
  { sym: 'NDX', name: 'Nasdaq 100', ref: '18,421' },
  { sym: 'DJIA', name: 'Dow Jones', ref: '39,142' },
  { sym: 'RUT', name: 'Russell 2000', ref: '2,071' },
  { sym: 'DXY', name: 'US Dollar', ref: '104.12' },
  { sym: 'US10Y', name: '10Y Yield', ref: '4.31%' },
  { sym: 'XAUUSD', name: 'Gold', ref: '2,312' },
  { sym: 'USOIL', name: 'WTI Crude', ref: '81.24' },
  { sym: 'BTCUSD', name: 'Bitcoin', ref: '67,840' },
  { sym: 'EURUSD', name: 'EUR/USD', ref: '1.0842' },
  { sym: 'USDJPY', name: 'USD/JPY', ref: '151.72' },
];

export default function GlobalMarketBar() {
  const { data: marketData, isLoading, error } = useQuery({
    queryKey: ['global-market-snapshot'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are a live financial data provider. Return current approximate market data for these instruments as of today (${new Date().toISOString().split('T')[0]}):

SPX (S&P 500), NDX (Nasdaq 100), DJIA (Dow Jones), RUT (Russell 2000), DXY (US Dollar Index), US10Y (US 10-Year Yield %), XAUUSD (Gold spot), USOIL (WTI Crude), BTCUSD (Bitcoin), EURUSD, USDJPY

For each provide:
- sym: the symbol above
- price: current price as string (formatted)
- change_pct: daily % change as number (positive = up, negative = down)
- direction: "up" or "down"

Use best available knowledge of recent market prices. Be accurate to market context.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            markets: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sym: { type: 'string' },
                  price: { type: 'string' },
                  change_pct: { type: 'number' },
                  direction: { type: 'string' }
                }
              }
            },
            updated_at: { type: 'string' }
          }
        }
      });
      return res;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  const markets = marketData?.markets || [];

  const getMarketData = (sym) => {
    return markets.find(m => m.sym === sym) || null;
  };

  return (
    <IntegrationGate error={error}>
      <div className="border-b border-slate-800/50 bg-[#0a0b0f]">
        <div className="px-6 overflow-x-auto">
          <div className="flex items-center gap-0 py-2 min-w-max">
            {MARKETS.map((mkt, i) => {
              const data = getMarketData(mkt.sym);
              const isUp = data ? data.direction === 'up' : true;
              const pct = data ? data.change_pct : 0;
              const price = data ? data.price : mkt.ref;

              return (
                <div key={mkt.sym}
                  className={`flex items-center gap-4 px-4 py-1.5 ${i < MARKETS.length - 1 ? 'border-r border-slate-800/60' : ''}`}>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-300">{mkt.sym}</span>
                      {isLoading ? (
                        <span className="text-[9px] text-slate-700">—</span>
                      ) : (
                        <div className={`flex items-center gap-0.5 ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                          <span className="text-[9px] font-mono">{pct > 0 ? '+' : ''}{pct.toFixed(2)}%</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-white">{price}</span>
                      <span className="text-[8px] text-slate-700">{mkt.name}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </IntegrationGate>
  );
}