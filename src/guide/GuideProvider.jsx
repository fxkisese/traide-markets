import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { useToast } from '../components/ui/toast';
import { createEngine } from './engine';
import { createProgressStore, EMPTY } from './progress';
import { TOURS, TOUR_MAP } from './tours';

const GuideContext = createContext(null);

/** { ready, progress, completed, active, start(id), stop(), toursForPage() } — null outside the app layout. */
export const useGuide = () => useContext(GuideContext);

const pathOf = (route) => new URL(route, window.location.origin);

/** Tours for the page at `loc`: the ones for this exact tab first. */
export function toursFor(loc) {
  const here = new URLSearchParams(loc.search);
  return TOURS
    .map((t) => {
      const u = pathOf(t.page);
      if (u.pathname.toLowerCase() !== loc.pathname.toLowerCase()) return null;
      const tab = u.searchParams.get('tab');
      return { t, rank: !tab ? 1 : tab === (here.get('tab') || null) ? 0 : 2 };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.t);
}

export function GuideProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [progress, setProgress] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(null);

  // The engine lives outside React; it reads the latest router and toast through refs.
  const refs = useRef({});
  refs.current.navigate = navigate;
  refs.current.location = location;
  refs.current.toast = toast;
  const store = useRef(null);
  const engine = useRef(null);
  if (!engine.current) {
    engine.current = createEngine({
      navigate: (to) => refs.current.navigate(to),
      getLocation: () => refs.current.location,
      notify: (title, description) => refs.current.toast?.({ title, description, tone: 'blue' }),
      onStep: (id, index) => { if (store.current) setProgress(store.current.set({ current_tour: id, current_step: index })); },
      onEnd: (id, reason) => {
        setActive(null);
        const s = store.current;
        if (!s || reason === 'replaced') return;
        const prev = s.get();
        const patch = { current_tour: null, current_step: null };
        if (reason === 'done') patch.completed_tours = [...new Set([...(prev.completed_tours || []), id])];
        if (id === 'welcome') patch.welcome_dismissed = true;
        setProgress(s.set(patch));
        s.flush();
        if (reason === 'done') {
          refs.current.toast?.({
            title: id === 'welcome' ? 'You’re all set' : 'Tour complete',
            description: 'Every feature has a short tour in the Help Center (the ? button).',
            tone: 'emerald',
          });
        }
      },
    });
  }

  const start = useCallback((id, index = 0) => {
    const tour = TOUR_MAP[id];
    if (!tour) return;
    setActive(id);
    engine.current.start(tour, index);
  }, []);
  const stop = useCallback(() => engine.current.stop(), []);

  // Load this user's progress, then resume a tour cut short by a refresh, or offer the welcome tour once.
  const email = user?.email;
  useEffect(() => {
    if (!email) return undefined;
    let cancelled = false;
    let timer;
    const s = createProgressStore(email);
    store.current = s;
    setProgress(s.get());
    s.load().then((p) => {
      if (cancelled) return;
      setProgress(p);
      setReady(true);
      if (engine.current.isRunning()) return;
      if (p.current_tour && TOUR_MAP[p.current_tour]) {
        timer = setTimeout(() => start(p.current_tour, p.current_step ?? 0), 800);
      } else if (!p.welcome_dismissed && !(p.completed_tours || []).includes('welcome')) {
        timer = setTimeout(() => { if (!engine.current.isRunning()) start('welcome'); }, 1200);
      }
    });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [email, start]);

  // Signing out (or leaving the app layout) ends any tour.
  useEffect(() => () => { if (engine.current?.isRunning()) engine.current.stop(); }, []);

  const value = useMemo(() => ({
    ready,
    progress,
    completed: new Set(progress.completed_tours || []),
    active,
    start,
    stop,
    toursForPage: () => toursFor(location),
  }), [ready, progress, active, start, stop, location]);

  return <GuideContext.Provider value={value}>{children}</GuideContext.Provider>;
}
