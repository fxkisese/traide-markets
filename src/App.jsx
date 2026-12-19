import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ToastProvider } from './components/ui/toast';
import Layout from './Layout';
import ProtectedRoute from './components/ProtectedRoute';
import PageNotFound from './lib/PageNotFound';
import { IS_LOCAL } from './api/base44Client';
import Login from './pages/Login';
import { Skeleton } from './components/ui';
import { priceStore } from './components/market/priceEngine';

const page = (name) => lazy(() => import(`./pages/${name}.jsx`));
const ROUTES = [
  ['/', 'Home'], ['/Terminal', 'Terminal'], ['/Journal', 'Journal'], ['/Analytics', 'Analytics'], ['/Compliance', 'Compliance'],
  ['/NSEHub', 'NSEHub'], ['/TradingUniversity', 'TradingUniversity'], ['/KnowledgeBase', 'KnowledgeBase'], ['/Checklist', 'Checklist'],
  ['/Psychology', 'Psychology'], ['/Coach', 'Coach'], ['/MarketsInsight', 'MarketsInsight'], ['/MarketAnalyzer', 'MarketAnalyzer'],
  ['/IntelligenceLab', 'IntelligenceLab'], ['/TradingOS', 'TradingOS'], ['/StockAnalyzer', 'StockAnalyzer'], ['/Community', 'Community'],
  ['/Discovery', 'Discovery'], ['/Profile', 'Profile'], ['/Moderation', 'Moderation', true], ['/StrategyEngine', 'StrategyEngine', true],
  ['/Migration', 'Migration'], ['/ShareCode', 'ShareCode'], ['/guide', 'Guide'],
].map(([path, name, admin]) => ({ path, Component: page(name), admin }));
// Public pages: open without signing in (store listings and Google sign-in link to them).
const PUBLIC = { '/privacy': page('Privacy'), '/terms': page('Terms') };

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-72" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-80" />
    </div>
  );
}

function Boot({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!IS_LOCAL) { setReady(true); return; }
    // Demo mode only: fill this browser with sample data the first time.
    import('./api/seed').then(({ seedIfNeeded }) => seedIfNeeded()).finally(() => { queryClient.invalidateQueries(); setReady(true); });
  }, []);
  if (!ready) return <BootScreen label="Booting TRAIDE terminal…" />;
  return children;
}

function BootScreen({ label }) {
  return (
    <div className="grid h-full place-items-center">
      <div className="flex flex-col items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 shadow-glow-emerald">
          <svg viewBox="0 0 24 24" className="h-6 w-6 animate-pulse" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>
        </span>
        <p className="label">{label}</p>
      </div>
    </div>
  );
}

function RequireSignIn({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Login />;
  return children;
}

/** Waits (up to 20 s) for the first real prices, so pages never flash made-up numbers. */
function MarketGate({ children }) {
  const [ready, setReady] = useState(priceStore.isSimulated);
  useEffect(() => {
    if (priceStore.isSimulated) return;
    const timeout = setTimeout(() => setReady(true), 20_000);
    priceStore.start().finally(() => { clearTimeout(timeout); setReady(true); });
    return () => clearTimeout(timeout);
  }, []);
  if (!ready) return <BootScreen label="Loading market prices…" />;
  return children;
}

export default function App() {
  const Public = PUBLIC[window.location.pathname.replace(/\/+$/, '').toLowerCase()];
  if (Public) return <Suspense fallback={null}><Public /></Suspense>;
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Boot>
          <AuthProvider>
            <RequireSignIn>
            <MarketGate>
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  {ROUTES.map(({ path, Component, admin }) => (
                    <Route key={path} path={path} element={
                      <Suspense fallback={<PageFallback />}>
                        {admin ? <ProtectedRoute admin><Component /></ProtectedRoute> : <Component />}
                      </Suspense>
                    } />
                  ))}
                  <Route path="*" element={<PageNotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
            </MarketGate>
            </RequireSignIn>
          </AuthProvider>
        </Boot>
      </ToastProvider>
    </QueryClientProvider>
  );
}
