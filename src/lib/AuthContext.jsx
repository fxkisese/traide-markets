import { createContext, useContext, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44, IS_LOCAL } from '../api/base44Client';

const AuthContext = createContext({ user: null, isLoading: true, isAdmin: false });

// Settings a brand-new account has not chosen yet. They match the fallbacks the rest of the
// app already uses, and the user can change every one of them in Profile or Compliance.
export const USER_DEFAULTS = {
  trading_style: 'Swing', experience: 'Beginner', primary_markets: ['NSE'], coach_mode: 'balanced',
  max_risk_per_trade: 1, max_daily_loss: 5000, max_weekly_loss: 15000, target_rr: 2,
  preferred_duration: 'Days–Weeks', account_balance_kes: 250000,
};

const withDefaults = (u) => (u && !IS_LOCAL
  ? { ...USER_DEFAULTS, ...Object.fromEntries(Object.entries(u).filter(([, v]) => v != null)), username: u.username || u.email.split('@')[0], full_name: u.full_name || u.email.split('@')[0] }
  : u);

export function AuthProvider({ children }) {
  const { data: user, isLoading } = useQuery({ queryKey: ['me'], queryFn: async () => withDefaults(await base44.auth.me()), staleTime: Infinity });
  useEffect(() => {
    if (user && !IS_LOCAL) import('../api/starter').then(({ ensureStarterData }) => ensureStarterData(user)).catch((e) => console.warn('[starter]', e));
  }, [user?.email, user?.role]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AuthContext.Provider value={{ user, isLoading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
