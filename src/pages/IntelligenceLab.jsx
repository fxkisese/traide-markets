import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import IntelligenceFeed from '../components/market/IntelligenceFeed';
import MarketToneBar from '../components/market/MarketToneBar';
import EconomicCalendarWidget from '../components/market/EconomicCalendarWidget';
import NarrativeEngine from '../components/market/NarrativeEngine';
import MacroDriversPanel from '../components/intelligence/MacroDriversPanel';
import CrossAssetPanel from '../components/intelligence/CrossAssetPanel';
import {
  Zap, Globe, Building2, Sunset, Sun, Activity
} from 'lucide-react';

const FEED_MODULES = [
  { id: 'breaking', label: 'Breaking', icon: Zap, color: 'text-rose-400', desc: 'Last 2 hours · Critical & High only' },
  { id: 'macro', label: 'Macro Radar', icon: Globe, color: 'text-blue-400', desc: 'Policy, rates, FX, commodities' },
  { id: 'corporate', label: 'Corporate', icon: Building2, color: 'text-purple-400', desc: 'Earnings, M&A, guidance' },
  { id: 'morning', label: 'Morning Brief', icon: Sun, color: 'text-amber-400', desc: 'Pre-market setup & catalysts' },
  { id: 'closing', label: 'Closing Wrap', icon: Sunset, color: 'text-indigo-400', desc: 'Daily themes & tomorrow watch' },
];

const USER_PROFILES = [
  { id: 'forex', label: 'Forex' },
  { id: 'stocks', label: 'Equities' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'options', label: 'Options' },
  { id: 'macro_investing', label: 'Macro' },
];

export default function IntelligenceLabPage() {
  const [activeModule, setActiveModule] = useState('breaking');
  const [userProfile, setUserProfile] = useState('forex');
  const [currentUser, setCurrentUser] = useState(null);
  // User is available from useAuth() hook - no useEffect needed

  const activeModuleData = FEED_MODULES.find(m => m.id === activeModule);
  const ActiveIcon = activeModuleData?.icon;

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Intelligence</p>
          <h1 className="text-xl font-bold text-white tracking-tight">Market Intelligence Engine</h1>
          <p className="text-[10px] text-slate-600 mt-1">Institutional-grade financial news intelligence · Bloomberg-standard coverage</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Profile selector */}
          <div className="flex items-center gap-1">
            <span className="text-[8px] text-slate-700 uppercase tracking-widest mr-1">Focus:</span>
            {USER_PROFILES.map(p => (
              <button key={p.id} onClick={() => setUserProfile(p.id)}
                className={`px-2 py-1 text-[8px] border rounded-sm transition-all font-mono ${
                  userProfile === p.id ? 'border-slate-600 text-slate-200 bg-slate-800/40' : 'border-slate-800 text-slate-700 hover:text-slate-500'
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Market Tone Bar */}
      <MarketToneBar />

      {/* Module Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] pb-1">
        {FEED_MODULES.map(m => {
          const Icon = m.icon;
          const isActive = activeModule === m.id;
          return (
            <button key={m.id} onClick={() => setActiveModule(m.id)}
              className={`flex items-center gap-2 px-3.5 py-2.5 border rounded-sm transition-all flex-shrink-0 ${
                isActive
                  ? 'border-slate-600 bg-slate-800/40 text-white'
                  : 'border-slate-800/60 text-slate-600 hover:text-slate-400 hover:border-slate-700/60'
              }`}>
              <Icon className={`w-3 h-3 ${isActive ? m.color : 'text-slate-700'}`} />
              <span className="text-[10px] font-medium">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Layout: Feed + Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">

        {/* Intelligence Feed — 2 cols */}
        <div className="xl:col-span-2">
          <div className="bg-[#080c12] border border-slate-800/60 rounded-sm p-4" style={{ minHeight: '70vh' }}>
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800/60">
              {ActiveIcon && <ActiveIcon className={`w-3.5 h-3.5 ${activeModuleData?.color}`} />}
              <div>
                <div className="text-[11px] font-semibold text-white">{activeModuleData?.label}</div>
                <div className="text-[8px] text-slate-700">{activeModuleData?.desc}</div>
              </div>
            </div>
            <IntelligenceFeed
              feedModule={activeModule}
              userProfile={userProfile}
              maxStories={10}
            />
          </div>
        </div>

        {/* Right Sidebar — 1 col */}
        <div className="space-y-4">

          {/* Economic Calendar */}
          <div style={{ height: '420px' }}>
            <EconomicCalendarWidget />
          </div>

          {/* Narrative Engine */}
          <NarrativeEngine />

          {/* Macro Drivers */}
          <MacroDriversPanel />

          {/* Cross-Asset Dynamics */}
          <CrossAssetPanel />

          {/* Market Impact Ranking */}
          <MarketImpactPanel userProfile={userProfile} />
        </div>
      </div>
    </div>
  );
}

// ─── Market Impact Panel ──────────────────────────────────────────────────────

function MarketImpactPanel({ userProfile }) {
  const { data, isLoading } = useQuery({
    queryKey: ['market-impact-ranking', userProfile],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are a senior market intelligence analyst. Current UTC: ${new Date().toISOString()}

Provide the top 5 highest market-impact stories RIGHT NOW ranked by market breadth and price impact.
User profile: ${userProfile}

For each story: a short title, the single most affected asset ticker, directional bias, impact score 1-10, and a 1-line rationale.
Be specific and data-driven. Use real events.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            top_stories: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  rank: { type: 'number' },
                  title: { type: 'string' },
                  lead_asset: { type: 'string' },
                  direction: { type: 'string', enum: ['Bullish', 'Bearish', 'Neutral'] },
                  impact_score: { type: 'number' },
                  rationale: { type: 'string' },
                }
              }
            }
          }
        }
      });
      return res;
    },
    refetchInterval: 10 * 60 * 1000,
    staleTime: 9 * 60 * 1000,
  });

  const stories = data?.top_stories || [];

  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm">
      <div className="flex items-center gap-2 mb-3">
        <Activity className="w-3.5 h-3.5 text-slate-600" />
        <span className="text-[9px] text-slate-600 uppercase tracking-widest font-semibold">Impact Ranking</span>
      </div>

      {isLoading ? (
        <div className="text-[8px] text-slate-800 animate-pulse py-3 text-center">Ranking stories…</div>
      ) : (
        <div className="space-y-2">
          {stories.map((s, i) => (
            <div key={i} className="flex items-start gap-2.5 p-2.5 bg-slate-900/40 border border-slate-800/40 rounded-sm">
              <span className="text-[10px] font-mono font-bold text-slate-700 w-4 flex-shrink-0">{s.rank}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-semibold text-slate-300 leading-snug mb-1">{s.title}</div>
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-mono bg-blue-950/30 text-blue-400 px-1.5 py-0.5 rounded-sm border border-blue-800/30">{s.lead_asset}</span>
                  <span className={`text-[8px] font-mono ${s.direction === 'Bullish' ? 'text-emerald-400' : s.direction === 'Bearish' ? 'text-rose-400' : 'text-slate-500'}`}>{s.direction}</span>
                  <span className="text-[8px] font-mono text-slate-700 ml-auto">Score: {s.impact_score}/10</span>
                </div>
                <p className="text-[8px] text-slate-600 mt-1 leading-relaxed">{s.rationale}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}