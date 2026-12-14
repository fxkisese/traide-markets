import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Menu, Bell, X, Clock, Sparkles, Heart, UserPlus, MessageCircle, Settings } from 'lucide-react';
import { NAV } from './nav';
import { cn, timeAgo } from './lib/utils';
import { useAuth } from './lib/AuthContext';
import { useEntityList, useEntityMutations } from './lib/hooks';
import NSETickerStrip from './components/nse/NSETickerStrip';
import CommandPalette from './components/CommandPalette';
import { SidebarSearch, TraderStatusWidget, MarketPulse, QuickActions } from './components/sidebar/SidebarWidgets';
import { Avatar } from './components/ui';
import { marketStatus, EAT_TIME } from './components/nse/nseData';
import { USER_BY_EMAIL } from './api/communityUsers';
import { IS_LOCAL } from './api/base44Client';

function Logo({ collapsed }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-fg">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>
      </span>
      {!collapsed && (
        <div className="leading-none">
          <p className="text-[15px] font-semibold tracking-tight text-slate-100">Traide</p>
          <p className="mt-0.5 text-xs text-slate-500">Markets · Kenya</p>
        </div>
      )}
    </Link>
  );
}

function SidebarNav({ collapsed, onNavigate }) {
  const { isAdmin } = useAuth();
  return (
    <nav className="space-y-4">
      {NAV.filter((g) => !g.admin || isAdmin).map((g) => (
        <div key={g.group}>
          {!collapsed ? <p className="mb-1 px-3 text-xs font-medium text-slate-500">{g.group}</p> : <div className="divider mx-auto mb-2 w-6" />}
          <div className="space-y-0.5">
            {g.items.map((it) => (
              <NavLink key={it.path} to={it.path} end={it.path === '/'} onClick={onNavigate} title={collapsed ? it.label : undefined}
                className={({ isActive }) => cn(
                  'group relative flex items-center gap-3 rounded-full px-3 py-2 text-[13px] transition-colors',
                  collapsed && 'justify-center px-0',
                  isActive ? 'bg-slate-800 font-semibold text-slate-100' : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                )}>
                {({ isActive }) => (
                  <>
                                        <it.icon className={cn('h-4 w-4 shrink-0 transition', isActive ? 'text-slate-100' : 'text-slate-400')} />
                    {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                    {!collapsed && it.badge && (
                      <span className={cn('rounded px-1.5 py-px text-xxs font-medium', 'bg-slate-900 text-slate-500 border border-slate-800')}>{it.badge}</span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const { data: items = [] } = useEntityList('SocialNotification');
  const { update } = useEntityMutations('SocialNotification');
  const unread = items.filter((n) => !n.read).length;
  const icons = { like: Heart, follow: UserPlus, comment: MessageCircle, ai_insight: Sparkles };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative grid h-9 w-9 place-items-center rounded-full text-slate-300 transition-colors hover:bg-slate-800" aria-label="Notifications">
        <Bell className="h-4 w-4" />
        {unread > 0 && <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-xxs font-bold text-white ring-2 ring-ink">{unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 z-50 mt-2 w-80 animate-fadeUp overflow-hidden bg-surface shadow-pop">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <p className="text-[13px] font-semibold text-slate-50">Notifications</p>
              {unread > 0 && <button onClick={() => items.filter((n) => !n.read).forEach((n) => update.mutate({ id: n.id, data: { read: true } }))} className="text-2xs font-medium text-blue-400 hover:text-blue-300">Mark all read</button>}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.map((n) => {
                const Icon = icons[n.type] || Bell;
                const actor = USER_BY_EMAIL[n.actor_email];
                return (
                  <div key={n.id} className={cn('flex gap-3 border-b border-slate-800/60 px-4 py-3', !n.read && 'bg-slate-900')}>
                    <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full', n.type === 'ai_insight' ? 'bg-purple-500/15 text-purple-300' : n.type === 'like' ? 'bg-rose-500/15 text-rose-300' : 'bg-blue-500/15 text-blue-300')}><Icon className="h-3.5 w-3.5" /></span>
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="text-slate-300"><span className="font-semibold text-slate-50">{actor?.full_name ?? (n.type === 'ai_insight' ? 'Coach AI' : 'Someone')}</span> {n.content}</p>
                      <p className="mt-0.5 text-2xs text-slate-500">{timeAgo(n.created_date)} ago</p>
                    </div>
                    {!n.read && <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-400" />}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MarketClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const ms = marketStatus(now);
  const tone = ms.state === 'open' ? 'text-emerald-400' : ms.state === 'pre' ? 'text-amber-400' : 'text-slate-500';
  return (
    <div className="hidden items-center gap-3 rounded-full border border-slate-800 bg-surface px-3 py-1.5 md:flex">
      <span className={cn('flex items-center gap-1.5 text-xs font-medium', tone)}>
        <span className={cn('h-1.5 w-1.5 rounded-full bg-current', false)} />
        NSE · {ms.label}
      </span>
      <span className="hidden text-2xs text-slate-500 lg:inline">{ms.countdown}</span>
      <span className="h-3 w-px bg-slate-800" />
      <span className="num flex items-center gap-1 text-xs text-slate-300"><Clock className="h-3 w-3 text-slate-500" />{EAT_TIME(now)} <span className="text-2xs text-slate-500">EAT</span></span>
    </div>
  );
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('traide:ui:collapsed') === '1'; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { user } = useAuth();
  const loc = useLocation();

  useEffect(() => { try { localStorage.setItem('traide:ui:collapsed', collapsed ? '1' : '0'); } catch { /* ignore */ } }, [collapsed]);
  useEffect(() => { setMobileOpen(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  useEffect(() => {
    const h = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const sidebar = (isMobile) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 items-center border-b border-slate-800/70 px-3', collapsed && !isMobile ? 'justify-center' : 'justify-between')}>
        <Logo collapsed={collapsed && !isMobile} />
        {isMobile && <button onClick={() => setMobileOpen(false)} className="p-1 text-slate-500"><X className="h-4 w-4" /></button>}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
        {(!collapsed || isMobile) && <SidebarSearch onOpen={() => setPaletteOpen(true)} />}
        {(!collapsed || isMobile) && <TraderStatusWidget />}
        <SidebarNav collapsed={collapsed && !isMobile} onNavigate={() => setMobileOpen(false)} />
        {(!collapsed || isMobile) && <MarketPulse />}
        {(!collapsed || isMobile) && <QuickActions />}
      </div>
      {!isMobile && (
        <button onClick={() => setCollapsed((c) => !c)} className="flex h-11 items-center justify-center gap-2 border-t border-slate-800 text-xs text-slate-500 transition-colors hover:text-slate-200">
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /> Collapse</>}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-full">
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden border-r border-slate-800 bg-ink transition-[width] duration-300 lg:block', collapsed ? 'w-[68px]' : 'w-[248px]')}>
        {sidebar(false)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] animate-fadeUp border-r border-slate-800 bg-surface">{sidebar(true)}</aside>
        </div>
      )}

      <div className={cn('flex min-w-0 flex-1 flex-col transition-[padding] duration-300', collapsed ? 'lg:pl-[68px]' : 'lg:pl-[248px]')}>
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-ink">
          <div className="flex h-14 items-center gap-3 px-4">
            <button onClick={() => setMobileOpen(true)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-800/60 lg:hidden" aria-label="Open menu"><Menu className="h-4 w-4" /></button>
            <div className="lg:hidden"><Logo collapsed /></div>
            <MarketClock />
            <span className="hidden items-center gap-1.5 rounded-md border border-amber-500/20 bg-amber-500/5 px-2 py-1 text-2xs font-medium text-amber-300/90 xl:flex" title="Prices are generated by a local simulator. Connect a licensed NSE feed for live data.">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />Simulated feed{IS_LOCAL ? ' · local mode' : ''}
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <button onClick={() => setPaletteOpen(true)} className="hidden w-64 items-center justify-between gap-2 rounded-full border border-slate-800 bg-surface px-4 py-2 text-[13px] text-slate-500 transition-colors hover:border-slate-700 sm:flex">
                Search <span className="kbd">Ctrl K</span>
              </button>
              <Link to="/Profile?tab=settings" className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition-colors hover:bg-slate-800" aria-label="Settings" title="Settings"><Settings className="h-4 w-4" /></Link>
              <Notifications />
              <Link to="/Profile" className="ml-1 flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition-colors hover:bg-slate-800">
                <Avatar name={user?.full_name} src={user?.profile_picture} size={30} />
                <div className="hidden leading-tight sm:block">
                  <p className="text-xs font-medium text-slate-200">{user?.full_name}</p>
                  <p className="text-2xs text-slate-500">@{user?.username} · {user?.role}</p>
                </div>
              </Link>
            </div>
          </div>
          <NSETickerStrip />
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 lg:py-6">
          <div key={loc.pathname} className="animate-fadeUp"><Outlet /></div>
        </main>
        <footer className="border-t border-slate-800 px-6 py-4 text-center text-xs text-slate-500">
          Traide Markets · Educational tool. Not investment advice. Market data simulated; fundamentals are reference values.
        </footer>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
