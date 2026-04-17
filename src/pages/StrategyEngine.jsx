import React, { useState, useEffect } from 'react';
import { Shield, Activity, Target, Zap, BarChart2, FileText, ClipboardList, Lock } from 'lucide-react';
import EngineOverview from '../components/strategy/EngineOverview';
import DetectedZones from '../components/strategy/DetectedZones';
import SignalQueue from '../components/strategy/SignalQueue';
import OrdersPanel from '../components/strategy/OrdersPanel';
import PositionsPanel from '../components/strategy/PositionsPanel';
import RiskControls from '../components/strategy/RiskControls';
import AuditLog from '../components/strategy/AuditLog';
import StrategyPerformance from '../components/strategy/StrategyPerformance';
import BotRunManager from '../components/strategy/BotRunManager';

const TABS = [
  { id: 'overview',    label: 'Overview',    icon: Activity },
  { id: 'zones',       label: 'Zones',       icon: Target },
  { id: 'signals',     label: 'Signals',     icon: Zap },
  { id: 'orders',      label: 'Orders',      icon: ClipboardList },
  { id: 'positions',   label: 'Positions',   icon: BarChart2 },
  { id: 'risk',        label: 'Risk Engine', icon: Shield },
  { id: 'performance', label: 'Performance', icon: BarChart2 },
  { id: 'logs',        label: 'Audit Log',   icon: FileText },
];

export default function StrategyEnginePage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    null /* TODO: replace with useAuth() */
      .then(user => { setCurrentUser(user); setLoading(false); })
      .catch(() => { setLoading(false); window.location.href = '/login'; });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-[10px] text-slate-700 uppercase tracking-widest animate-pulse">Authenticating…</div>
      </div>
    );
  }

  // Hard RBAC gate — admin only
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Lock className="w-8 h-8 text-slate-700 mx-auto" />
          <div className="text-sm font-semibold text-slate-600">Access Restricted</div>
          <p className="text-[10px] text-slate-700 max-w-xs">This module requires administrator privileges. Contact your account administrator.</p>
        </div>
      </div>
    );
  }

  const activeTabData = TABS.find(t => t.id === activeTab);

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em]">Traide Markets · Admin Only</p>
            <span className="text-[7px] px-1.5 py-0.5 bg-rose-950/30 border border-rose-800/40 text-rose-500 font-mono rounded-sm">RESTRICTED</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">Strategy Engine</h1>
          <p className="text-[10px] text-slate-600 mt-0.5">Supply & Demand — Internal Execution Infrastructure</p>
        </div>
        <div className="flex-shrink-0">
          <BotRunManager currentUser={currentUser} />
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none] border-b border-slate-800/60 pb-0">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-[10px] font-medium border-b-2 transition-all flex-shrink-0 -mb-px ${
                isActive
                  ? 'border-blue-500 text-white'
                  : 'border-transparent text-slate-600 hover:text-slate-400 hover:border-slate-700'
              }`}
            >
              <Icon className={`w-3 h-3 ${isActive ? 'text-blue-400' : 'text-slate-700'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div>
        {activeTab === 'overview'    && <EngineOverview />}
        {activeTab === 'zones'       && <DetectedZones />}
        {activeTab === 'signals'     && <SignalQueue />}
        {activeTab === 'orders'      && <OrdersPanel />}
        {activeTab === 'positions'   && <PositionsPanel />}
        {activeTab === 'risk'        && <RiskControls />}
        {activeTab === 'performance' && <StrategyPerformance />}
        {activeTab === 'logs'        && <AuditLog />}
      </div>
    </div>
  );
}