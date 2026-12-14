import { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '../api/base44Client';

const AuthContext = createContext({ user: null, isLoading: true, isAdmin: false });

export function AuthProvider({ children }) {
  const { data: user, isLoading } = useQuery({ queryKey: ['me'], queryFn: () => base44.auth.me(), staleTime: Infinity });
  return (
    <AuthContext.Provider value={{ user, isLoading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
