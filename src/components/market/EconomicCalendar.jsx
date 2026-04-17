import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { Calendar } from 'lucide-react';

const IMPACT_COLORS = {
  High: { text: 'text-rose-400', bg: 'bg-rose-500', dot: 'bg-rose-500' },
  Medium: { text: 'text-amber-400', bg: 'bg-amber-500', dot: 'bg-amber-500' },
  Low: { text: 'text-slate-500', bg: 'bg-slate-600', dot: 'bg-slate-700' },
};

export default function EconomicCalendarWidget({ compact = false }) {
  const { data, isLoading } = useQuery({
    queryKey: ['economic-calendar'],
    queryFn: async () => {
      const now = new Date();
      const res = await InvokeLLM({
        prompt: `You are an institutional economic calendar system. Current UTC time: ${now.toISOString()}

Provide upcoming economic events and data releases for the next 48 hours.
Include: event name, country, scheduled time UTC, expected impact, consensus forecast if available, and why traders should watch it.
Focus on: central bank decisions, CPI, NFP, GDP, PMI, retail sales, FOMC minutes, treasury auctions, earnings (major only).
Return events sorted by time (nearest first). Maximum 8 events.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            events: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  event_name: { type: 'string' },
                  country: { type: 'string' },
                  scheduled_utc: { type: 'string' },
                  impact: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                  forecast: { type: 'string' },
                  previous: { type: 'string' },
                  why_watch: { type: 'string' },
                  assets_to_watch: { type: 'array', items: { type: 'string' } },
                  pre_event_briefing: { type: 'string' },
                }
              }
            }
          }
        }
      });
      return res;
    },
    refetchInterval: 60 * 60 * 1000,
    staleTime: 55 * 60 * 1000,
  });

  const events = data?.events || [];
  const highImpact = events.filter(e => e.impact === 'High');

  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm h-full flex flex-col">
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest font-semibold">Economic Calendar</span>
        </div>
        {highImpact.length > 0 && (
          <span className="text-[8px] px-1.5 py-0.5 bg-rose-950/50 text-rose-400 border border-rose-800/40 rounded-sm font-mono">
            {highImpact.length} HIGH
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="text-[8px] text-slate-800 animate-pulse py-4 text-center">Fetching calendar…</div>
      ) : events.length === 0 ? (
        <div className="text-[9px] text-slate-700 py-4 text-center">No events in next 48h</div>
      ) : (
        <div className="space-y-1.5 overflow-y-auto flex-1 [scrollbar-width:none]">
          {events.map((ev, i) => {
            const imp = IMPACT_COLORS[ev.impact] || IMPACT_COLORS.Low;
            return (
              <div key={i} className="flex items-start gap-2.5 p-2.5 bg-slate-900/40 border border-slate-800/40 rounded-sm hover:border-slate-700/60 transition-all group">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1 ${imp.dot}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[8px] text-slate-700 font-mono">{ev.country}</span>
                    <span className="text-[7px] text-slate-800">·</span>
                    <span className="text-[8px] text-slate-700 font-mono">{ev.scheduled_utc}</span>
                    <span className={`text-[7px] font-mono ml-auto ${imp.text}`}>{ev.impact}</span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-300">{ev.event_name}</div>
                  {!compact && ev.forecast && (
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[8px] text-slate-700">Forecast: <span className="text-slate-500">{ev.forecast}</span></span>
                      {ev.previous && <span className="text-[8px] text-slate-700">Prev: <span className="text-slate-500">{ev.previous}</span></span>}
                    </div>
                  )}
                  {!compact && ev.assets_to_watch?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {ev.assets_to_watch.map(a => (
                        <span key={a} className="text-[7px] px-1 py-0.5 bg-blue-950/20 text-blue-500 rounded-sm font-mono">{a}</span>
                      ))}
                    </div>
                  )}
                  {!compact && ev.why_watch && (
                    <p className="text-[9px] text-slate-600 mt-1 leading-relaxed">{ev.why_watch}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}