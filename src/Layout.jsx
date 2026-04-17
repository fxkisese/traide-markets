import React, { useState } from 'react';
import BrandLogo from '@/components/BrandLogo';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { useAuth } from '@/lib/AuthContext';
import {
  LayoutDashboard, BookOpen, BarChart2, ShieldCheck, FileText,
  CheckSquare, Brain, Activity, User, TrendingUp, Monitor,
  Menu, X, ChevronDown, ChevronUp, MessageCircle, Telescope, Cpu, GraduationCap, LineChart,
  LogOut
} from 'lucide-react';
import SidebarSearch from './components/sidebar/SidebarSearch';
import TraderStatusWidget from './components/sidebar/TraderStatusWidget';
import MarketPulse from './components/sidebar/MarketPulse';
import QuickActions from './components/sidebar/QuickActions';
import GlobalDevBanner from './components/GlobalDevBanner';

const NAV_GROUPS = [
  {
    id: 'operate',
    label: 'Operate',
    items: [
      { name: 'Command Center', icon: LayoutDashboard, path: 'Home' },
      { name: 'Terminal', icon: Monitor, path: 'Terminal' },
      { name: 'Markets Insight', icon: LineChart, path: 'MarketsInsight' },
    ]
  },
  {
    id: 'review',
    label: 'Review',
    items: [
      { name: 'Journal', icon: BookOpen, path: 'Journal' },
      { name: 'Analytics', icon: BarChart2, path: 'Analytics' },
      { name: 'Compliance', icon: ShieldCheck, path: 'Compliance' },
      { name: 'Psychology', icon: Brain, path: 'Psychology' },
    ]
  },
  {
    id: 'improve',
    label: 'Improve',
    items: [
      { name: 'Coach AI', icon: MessageCircle, path: 'Coach' },
      { name: 'Trading OS', icon: Activity, path: 'TradingOS' },
      { name: 'Trading University', icon: GraduationCap, path: 'TradingUniversity' },
      { name: 'Knowledge Base', icon: FileText, path: 'KnowledgeBase' },
      { name: 'Community', icon: Telescope, path: 'Community' },
      { name: 'Checklist', icon: CheckSquare, path: 'Checklist' },
    ]
  },
];

// Contextual badges shown on nav items
const BADGES = {
  Journal: { label: 'Log trade', color: 'bg-emerald-500/20 text-emerald-400' },
  Analytics: { label: 'Report', color: 'bg-blue-500/20 text-blue-400' },
  Compliance: { label: 'Check', color: 'bg-amber-500/20 text-amber-400' },
  Coach: { label: 'AI ready', color: 'bg-purple-500/20 text-purple-400' },
};

function NavGroup({ group, currentPageName, onNavigate, isAdmin }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="mb-1 mt-3">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-3 py-1.5 group"
      >
        <span className="text-[10px] text-[#808080] uppercase tracking-[0.15em] font-semibold group-hover:text-white transition-colors">
          {group.label}
        </span>
        {collapsed
          ? <ChevronDown className="w-2.5 h-2.5 text-[#808080] group-hover:text-white" />
          : <ChevronUp className="w-2.5 h-2.5 text-[#808080] group-hover:text-white" />}
      </button>

      {!collapsed && (
        <div className="space-y-0.5 px-0 mt-1">
          {group.items.map(item => {
            const Icon = item.icon;
            const isActive = currentPageName === item.path;
            const badge = BADGES[item.name];

            return (
              <Link
                key={item.name}
                to={createPageUrl(item.path)}
                onClick={onNavigate}
                className={`group flex items-center gap-2.5 px-4 py-2 transition-all relative ${
                  isActive
                    ? 'bg-white/[0.03] text-white border-l-2 border-white'
                    : 'text-[#808080] hover:bg-white/[0.01] hover:text-white border-l-2 border-transparent'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-white' : 'text-[#808080] group-hover:text-[#b3b3b3]'} />
                <span className="text-[11px] font-medium flex-1">{item.name}</span>
                {badge && !isActive && (
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-sm font-mono ${badge.color}`}>
                    {badge.label}
                  </span>
                )}
              </Link>
            );
          })}
          {isAdmin && group.id === 'operate' && (
            <>
              <Link
                to={createPageUrl('Moderation')}
                onClick={onNavigate}
                className={`group flex items-center gap-2.5 px-4 py-2 transition-all relative border-l-2 border-transparent ${
                  currentPageName === 'Moderation'
                    ? 'bg-white/[0.03] text-white border-white'
                    : 'text-[#808080] hover:bg-white/[0.01] hover:text-white'
                }`}
              >
                <ShieldCheck size={14} className="text-[#808080] group-hover:text-[#b3b3b3]" />
                <span className="text-[11px] font-medium">Moderation</span>
                <span className="text-[8px] px-1.5 py-0.5 rounded-sm font-mono bg-[#7f1d1d]/20 text-[#7f1d1d]">Admin</span>
              </Link>
              <Link
                to={createPageUrl('StrategyEngine')}
                onClick={onNavigate}
                className={`group flex items-center gap-2.5 px-4 py-2 transition-all relative border-l-2 border-transparent ${
                  currentPageName === 'StrategyEngine'
                    ? 'bg-white/[0.03] text-white border-white'
                    : 'text-[#808080] hover:bg-white/[0.01] hover:text-white'
                }`}
              >
                <Cpu size={14} className="text-[#808080] group-hover:text-[#b3b3b3]" />
                <span className="text-[11px] font-medium">Strategy Engine</span>
                <span className="text-[8px] px-1.5 py-0.5 rounded-sm font-mono bg-[#7f1d1d]/20 text-[#7f1d1d]">Admin</span>
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children, currentPageName }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user: currentUser, signOut } = useAuth();

  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <>
      <GlobalDevBanner />
      <div className="min-h-screen bg-[#050505] pt-8">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-[#050505]/95 backdrop-blur-sm border-b border-[#1A1A1A]">
        <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-2">
          <BrandLogo className="w-8 h-8" />
          <span className="text-base font-bold text-white tracking-wider">TRAIDE MARKETS</span>
          </div>
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 rounded-sm hover:bg-[#121214] text-[#808080]">
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-[#050505] border-r border-[#1A1A1A] z-50 transition-transform duration-300 flex flex-col ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0`}>

        {/* Logo */}
        <div className="px-4 py-4 border-b border-[#1A1A1A] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-32 h-auto" />
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 space-y-1
          [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">

          {/* Search */}
          <SidebarSearch onClose={closeSidebar} />

          {/* Trader Status */}
          <TraderStatusWidget />

          {/* Market Pulse */}
          <MarketPulse />

          {/* Quick Actions */}
          <QuickActions onClose={closeSidebar} />

          {/* Divider */}
          <div className="mx-3 border-t border-[#1A1A1A] my-1" />

          {/* Navigation Groups */}
          {NAV_GROUPS.map(group => (
            <NavGroup
              key={group.id}
              group={group}
              currentPageName={currentPageName}
              onNavigate={closeSidebar}
              isAdmin={currentUser?.role === 'admin'}
            />
          ))}
        </div>

        {/* Footer — Profile + Sign Out */}
        <div className="flex-shrink-0 border-t border-[#1A1A1A] p-3 space-y-1">
          <Link
            to={createPageUrl('Profile')}
            onClick={closeSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 transition-all border-l-2 ${
              currentPageName === 'Profile'
                ? 'bg-white/[0.03] text-white border-white'
                : 'text-[#808080] hover:bg-white/[0.01] hover:text-white border-transparent'
            }`}
          >
            <div className="w-6 h-6 rounded-sm bg-[#121214] border border-[#1A1A1A] flex items-center justify-center flex-shrink-0">
              <User size={12} className="text-[#808080]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-medium truncate">{currentUser?.full_name || 'Profile'}</div>
              <div className="text-[8px] text-[#4d4d4d] truncate">{currentUser?.email || ''}</div>
            </div>
          </Link>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-[#808080] hover:bg-white/[0.01] hover:text-white transition-all border-l-2 border-transparent"
          >
            <LogOut size={12} />
            <span className="text-[11px] font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/80 z-40 lg:hidden" onClick={closeSidebar} />
      )}

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 p-6">
        <div className="w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
    </>
  );
}