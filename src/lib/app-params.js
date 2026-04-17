/// <reference types="vite/client" />

/**
 * App parameters — simplified for standalone Supabase setup.
 * Removed all Base44-specific parameter handling.
 */

export const appParams = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
};
