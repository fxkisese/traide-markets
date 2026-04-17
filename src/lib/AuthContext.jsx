import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    // Check current session on mount
    checkSession();

    // Listen for auth state changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[Auth] State change:', event);
        if (session?.user) {
          const userData = mapSupabaseUser(session.user);
          setUser(userData);
          setIsAuthenticated(true);
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
        setIsLoadingAuth(false);
      }
    );

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  const checkSession = async () => {
    try {
      setIsLoadingAuth(true);
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('[Auth] Session check error:', error);
        setAuthError({ type: 'session_error', message: error.message });
        setIsLoadingAuth(false);
        return;
      }

      if (session?.user) {
        const userData = mapSupabaseUser(session.user);
        setUser(userData);
        setIsAuthenticated(true);
      }
      setIsLoadingAuth(false);
    } catch (err) {
      console.error('[Auth] Unexpected error:', err);
      setAuthError({ type: 'unknown', message: err.message });
      setIsLoadingAuth(false);
    }
  };

  /**
   * Map Supabase user object to the shape expected by the app.
   * Base44 user had: email, full_name, role, etc.
   */
  function mapSupabaseUser(supabaseUser) {
    return {
      id: supabaseUser.id,
      email: supabaseUser.email,
      full_name: supabaseUser.user_metadata?.full_name || supabaseUser.email?.split('@')[0] || '',
      role: supabaseUser.user_metadata?.role || 'user',
      avatar_url: supabaseUser.user_metadata?.avatar_url || null,
      created_at: supabaseUser.created_at,
      // Keep the raw Supabase user for cases that need it
      _raw: supabaseUser,
    };
  }

  const signUp = async (email, password, metadata = {}) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata, // e.g. { full_name: 'John Doe' }
      },
    });

    if (error) {
      console.error('[Auth] Sign up error:', error);
      setAuthError({ type: 'signup_error', message: error.message });
      throw error;
    }

    return data;
  };

  const signIn = async (email, password) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('[Auth] Sign in error:', error);
      setAuthError({ type: 'signin_error', message: error.message });
      throw error;
    }

    return data;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('[Auth] Sign out error:', error);
    }
    setUser(null);
    setIsAuthenticated(false);
  };

  const updateProfile = async (updates) => {
    const { data, error } = await supabase.auth.updateUser({
      data: updates,
    });

    if (error) {
      console.error('[Auth] Update profile error:', error);
      throw error;
    }

    // Refresh user state
    if (data.user) {
      setUser(mapSupabaseUser(data.user));
    }
    return data;
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings: false, // Not needed without Base44
      authError,
      appPublicSettings: null, // Not needed without Base44
      signUp,
      signIn,
      signOut,
      logout: signOut, // Alias for backward compat
      updateProfile,
      navigateToLogin: () => {}, // No-op, routing handles this now
      checkAppState: checkSession,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
