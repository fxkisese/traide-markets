import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, startOfWeek, endOfWeek, addMonths, subMonths, isSameMonth, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

export default function AdvancedPnLCalendar({ trades = [] } = {}) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);
  const dateRange = eachDayOfInterval({ start: startDate, end: endDate });

  const getDayStats = (day) => {
    const dayTrades = trades.filter(t => t.entry_date && isSameDay(new Date(t.entry_date), day));
    const pnl = dayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const wins = dayTrades.filter(t => t.win).length;
    const losses = dayTrades.length - wins;

    return {
      trades: dayTrades.length,
      pnl,
      wins,
      losses,
      winRate: dayTrades.length > 0 ? (wins / dayTrades.length) * 100 : 0,
      dayTrades,
    };
  };

  const monthTrades = trades.filter(t => t.entry_date && isSameMonth(new Date(t.entry_date), currentMonth));
  const monthPnL = monthTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const monthWins = monthTrades.filter(t => t.win).length;
  const monthLosses = monthTrades.length - monthWins;
  const monthWinRate = monthTrades.length > 0 ? (monthWins / monthTrades.length) * 100 : 0;

  const daysWithTrades = dateRange
    .filter(day => isSameMonth(day, currentMonth))
    .map(day => ({ day, ...getDayStats(day) }))
    .filter(d => d.trades > 0);

  const bestDay = daysWithTrades.reduce((best, current) => (current.pnl > (best?.pnl || -Infinity) ? current : best), null);
  const worstDay = daysWithTrades.reduce((worst, current) => (current.pnl < (worst?.pnl || Infinity) ? current : worst), null);

  const getCellColor = (pnl, tradesCount) => {
    if (tradesCount === 0) return 'bg-slate-900/30';
    const intensity = Math.min(Math.abs(pnl) / 200, 1);

    if (pnl > 0) {
      if (intensity > 0.7) return 'bg-emerald-500/70 border-emerald-400';
      if (intensity > 0.4) return 'bg-emerald-500/50 border-emerald-500';
      return 'bg-emerald-500/30 border-emerald-600';
    }

    if (pnl < 0) {
      if (intensity > 0.7) return 'bg-rose-500/70 border-rose-400';
      if (intensity > 0.4) return 'bg-rose-500/50 border-rose-500';
      return 'bg-rose-500/30 border-rose-600';
    }

    return 'bg-slate-700/30 border-slate-600';
  };

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="border-b border-slate-800">
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-blue-400" />
            Performance Calendar
          </CardTitle>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-white font-semibold min-w-[140px] text-center">{format(currentMonth, 'MMMM yyyy')}</span>
            <Button variant="outline" size="sm" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button variant="default" size="sm" onClick={() => setCurrentMonth(new Date())}>
              Today
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-400 mb-1">Total P&L</div>
            <div className={`text-xl font-bold ${monthPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {monthPnL >= 0 ? '+' : ''}${monthPnL.toFixed(2)}
            </div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-400 mb-1">Total Trades</div>
            <div className="text-xl font-bold text-white">{monthTrades.length}</div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-400 mb-1">Win Rate</div>
            <div className="text-xl font-bold text-white">{monthWinRate.toFixed(1)}%</div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-400 mb-1">Best Day</div>
            <div className="text-xl font-bold text-emerald-400">{bestDay ? `+$${bestDay.pnl.toFixed(0)}` : '-'}</div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
            <div className="text-xs text-slate-400 mb-1">Worst Day</div>
            <div className="text-xl font-bold text-rose-400">{worstDay ? `-$${Math.abs(worstDay.pnl).toFixed(0)}` : '-'}</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center text-sm font-semibold text-slate-400 py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {dateRange.map((day, idx) => {
              const stats = getDayStats(day);
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isCurrentDay = isToday(day);
              const isSelected = selectedDay && isSameDay(day, selectedDay);

              return (
                <div
                  key={idx}
                  onClick={() => stats.trades > 0 && setSelectedDay(day)}
                  className={`relative aspect-square rounded-lg border-2 transition-all cursor-pointer ${getCellColor(stats.pnl, stats.trades)} ${!isCurrentMonth ? 'opacity-30' : 'opacity-100'} ${isCurrentDay ? 'ring-2 ring-blue-400' : ''} ${isSelected ? 'ring-2 ring-white scale-105' : ''} ${stats.trades > 0 ? 'hover:scale-105 hover:z-10' : ''} flex flex-col items-center justify-center p-2`}
                >
                  <div className={`text-sm font-semibold ${stats.trades > 0 ? 'text-white' : 'text-slate-500'}`}>{format(day, 'd')}</div>
                  {stats.trades > 0 && (
                    <>
                      <div className={`text-[10px] font-bold mt-1 ${stats.pnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {stats.pnl >= 0 ? '+' : ''}{stats.pnl.toFixed(0)}
                      </div>
                      <div className="text-[9px] text-slate-300 mt-0.5">{stats.trades} trade{stats.trades > 1 ? 's' : ''}</div>
                    </>
                  )}
                  {isCurrentDay && <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-400 rounded-full" />}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 mt-6 pt-6 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-emerald-500/70 border border-emerald-400" />
            <span className="text-xs text-slate-400">Big Win</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-emerald-500/30 border border-emerald-600" />
            <span className="text-xs text-slate-400">Small Win</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-slate-700/30 border border-slate-600" />
            <span className="text-xs text-slate-400">Break Even</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-rose-500/30 border border-rose-600" />
            <span className="text-xs text-slate-400">Small Loss</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-rose-500/70 border border-rose-400" />
            <span className="text-xs text-slate-400">Big Loss</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
