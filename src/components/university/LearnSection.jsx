import React, { useState } from 'react';
import { ChevronRight, Clock } from 'lucide-react';
import LessonViewer from './LessonViewer';

const TRACKS = [
  {
    id: 'forex_basics',
    title: 'Forex Fundamentals',
    difficulty: 'beginner',
    time: '4 hours',
    lessons: 12,
    desc: 'Currency pairs, pips, leverage, and market structure',
    market: 'forex'
  },
  {
    id: 'supply_demand',
    title: 'Supply & Demand Trading',
    difficulty: 'intermediate',
    time: '6 hours',
    lessons: 15,
    desc: 'Zone identification, RBR/DBD, fresh zones, and execution',
    market: 'forex'
  },
  {
    id: 'ict_concepts',
    title: 'ICT Concepts',
    difficulty: 'advanced',
    time: '8 hours',
    lessons: 20,
    desc: 'Order blocks, liquidity, fair value gaps, and market maker models',
    market: 'forex'
  },
  {
    id: 'risk_management',
    title: 'Risk Management Mastery',
    difficulty: 'beginner',
    time: '3 hours',
    lessons: 10,
    desc: 'Position sizing, R:R, drawdown control, and capital preservation',
    market: 'all'
  },
  {
    id: 'psychology',
    title: 'Trading Psychology',
    difficulty: 'intermediate',
    time: '5 hours',
    lessons: 14,
    desc: 'Discipline, emotion control, revenge trading, and mindset',
    market: 'all'
  },
  {
    id: 'stocks_basics',
    title: 'Stock Market Fundamentals',
    difficulty: 'beginner',
    time: '5 hours',
    lessons: 13,
    desc: 'Equity basics, earnings, technical analysis, and stock selection',
    market: 'stocks'
  },
  {
    id: 'options_intro',
    title: 'Options Trading Introduction',
    difficulty: 'intermediate',
    time: '7 hours',
    lessons: 18,
    desc: 'Calls, puts, spreads, Greeks, and strategy basics',
    market: 'options'
  },
  {
    id: 'macro_fundamentals',
    title: 'Macro & Fundamentals',
    difficulty: 'advanced',
    time: '6 hours',
    lessons: 16,
    desc: 'Central banks, interest rates, inflation, and economic cycles',
    market: 'all'
  },
];

const DIFFICULTY_COLORS = {
  beginner: 'text-emerald-400 bg-emerald-950/30 border-emerald-800/40',
  intermediate: 'text-amber-400 bg-amber-950/30 border-amber-800/40',
  advanced: 'text-rose-400 bg-rose-950/30 border-rose-800/40',
};

export default function LearnSection({ userProgress = [], trades = [] }) {
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [filter, setFilter] = useState('all');

  const filteredTracks = filter === 'all' 
    ? TRACKS 
    : TRACKS.filter(t => t.market === filter || t.market === 'all');

  const getTrackProgress = (trackId) => {
    const trackLessons = userProgress.filter(p => p.track_id === trackId);
    const completed = trackLessons.filter(p => p.status === 'completed').length;
    return { completed, total: TRACKS.find(t => t.id === trackId)?.lessons || 0 };
  };

  if (selectedTrack) {
    return <LessonViewer track={selectedTrack} onBack={() => setSelectedTrack(null)} userProgress={userProgress} />;
  }

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex items-center gap-2">
        {['all', 'forex', 'stocks', 'options'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-[10px] border rounded-sm transition-all ${
              filter === f
                ? 'border-blue-500/60 bg-blue-500/10 text-blue-400'
                : 'border-slate-800 text-slate-500 hover:border-slate-700'
            }`}>
            {f === 'all' ? 'All Markets' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Tracks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTracks.map(track => {
          const progress = getTrackProgress(track.id);
          const progressPercent = track.lessons > 0 ? (progress.completed / track.lessons) * 100 : 0;
          const isStarted = progress.completed > 0;
          
          return (
            <button key={track.id} onClick={() => setSelectedTrack(track)}
              className="p-5 bg-[#0d1117] border border-slate-800/80 hover:border-slate-700 rounded-sm text-left transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-white group-hover:text-blue-400 transition-colors mb-1">
                    {track.title}
                  </h3>
                  <p className="text-[10px] text-slate-600 leading-relaxed">{track.desc}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-700 group-hover:text-slate-500 flex-shrink-0 ml-2" />
              </div>

              <div className="flex items-center gap-2 mb-3">
                <span className={`text-[8px] px-2 py-1 border rounded-sm ${DIFFICULTY_COLORS[track.difficulty]}`}>
                  {track.difficulty}
                </span>
                <span className="text-[9px] text-slate-700 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {track.time}
                </span>
                <span className="text-[9px] text-slate-700">{track.lessons} lessons</span>
              </div>

              {/* Progress */}
              {isStarted && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[9px] text-slate-600">Progress</span>
                    <span className="text-[9px] text-slate-500 font-mono">{progress.completed}/{track.lessons}</span>
                  </div>
                  <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}