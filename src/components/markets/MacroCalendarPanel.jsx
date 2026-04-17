import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Calendar } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const IMPACT_COLORS = {
  high: { dot: 'bg-rose-500', text: 'text-rose-400', border: 'border-rose-500/30' },
  medium: { dot: 'bg-amber-500', text: 'text-amber-400', border: 'border-amber-500/30' },
  low: { dot: 'bg-slate-600', text: 'text-slate-500', border: 'border-slate-700' },
};

export default function MacroCalendarPanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['macro-calendar'],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `List the 8 most important upcoming macroeconomic and market events from today (${new Date().toISOString().split('T')[0]}) through the next 2 weeks.

Focus on high-impact events: Fed decisions, CPI, PCE, NFP, GDP, FOMC minutes, ECB, BOJ, earnings, bond auctions, OPEC.

For each event:
- date: date string (e.g., "Mar 20")
- day: day of week abbreviation (e.g., "Wed")
- event: event name
- time: approximate time (e.g., "8:30 AM ET", "TBD")
- country: country or region flag (e.g., "🇺🇸 US", "🇪🇺 EU")
- impact: "high", "medium", or "low"
- previous: previous reading if applicable
- forecast: consensus forecast if available
- asset_focus: main asset classes affected (e.g., "USD, Bonds, Equities")

Sort chronologically. Be accurate to the current economic calendar.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            events: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  date: { type: 'string' },
                  day: { type: 'string' },
                  event: { type: 'string' },
                  time: { type: 'string' },
                  country: { type: 'string' },
                  impact: { type: 'string' },
                  previous: { type: 'string' },
                  forecast: { type: 'string' },
                  asset_focus: { type: 'string' }
                }
              }
            }
          }
        }
      });
      return res.events || [];
    },
    staleTime: 30 * 60 * 1000,
  });

  const events = data || [];

  return (
    <IntegrationGate error={error}>
      <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800/60">
          <Calendar className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[10px] font-semibold text-white uppercase tracking-widest">Macro Calendar</span>
        </div>
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[0,1,2,3,4].map(i => (
              <div key={i} className="animate-pulse space-y-1.5">
                <div className="h-2.5 bg-slate-800 rounded w-3/4" />
                <div className="h-2 bg-slate-800/60 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/30">
            {events.map((ev, i) => {
              const colors = IMPACT_COLORS[ev.impact] || IMPACT_COLORS.low;
              return (
                <div key={i} className={`px-4 py-3 hover:bg-slate-800/10 transition-colors ${ev.impact === 'high' ? 'border-l-2 border-rose-500/40 pl-3.5' : ''}`}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${colors.dot}`} />
                      <span className="text-[9px] text-slate-500 font-mono">{ev.day} {ev.date}</span>
                      <span className="text-[8px] text-slate-700">{ev.time}</span>
                    </div>
                    <span className="text-[8px] text-slate-700">{ev.country}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-white mb-1.5 leading-tight">{ev.event}</div>
                  <div className="flex items-center gap-3 flex-wrap">
                    {ev.forecast && (
                      <div className="text-[8px]">
                        <span className="text-slate-700">Forecast </span>
                        <span className="text-slate-400 font-mono">{ev.forecast}</span>
                      </div>
                    )}
                    {ev.previous && (
                      <div className="text-[8px]">
                        <span className="text-slate-700">Prev </span>
                        <span className="text-slate-500 font-mono">{ev.previous}</span>
                      </div>
                    )}
                    {ev.asset_focus && (
                      <div className="text-[8px] text-blue-400/70 ml-auto">{ev.asset_focus}</div>
                    )}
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