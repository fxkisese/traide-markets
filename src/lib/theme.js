import { useCallback, useEffect, useState } from 'react';

/**
 * Appearance preference: 'light' | 'dark' | 'system'.
 * Stored per browser. index.html applies it before first paint to avoid a flash;
 * this module keeps it in sync afterwards.
 */
export const THEME_KEY = 'traide:theme';
export const THEMES = ['light', 'dark', 'system'];
const EVENT = 'traide:themechange';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePreference() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return THEMES.includes(v) ? v : 'light';
  } catch {
    return 'light';
  }
}

export const resolveTheme = (pref) => (pref === 'system' ? (media().matches ? 'dark' : 'light') : pref);

function apply(pref) {
  const dark = resolveTheme(pref) === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  // Browser chrome and the installed app's status bar follow the app's theme, not only the phone's.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#121212' : '#f6f7f8'));
  window.dispatchEvent(new CustomEvent('traide:themeapplied', { detail: dark ? 'dark' : 'light' }));
}

export function setThemePreference(pref) {
  try { localStorage.setItem(THEME_KEY, pref); } catch { /* storage unavailable: still apply for this visit */ }
  apply(pref);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: pref }));
}

/** Call once at startup: applies the stored theme and follows OS changes in "system" mode. */
export function initTheme() {
  apply(getThemePreference());
  media().addEventListener('change', () => { if (getThemePreference() === 'system') apply('system'); });
  // Keep other open tabs in step.
  window.addEventListener('storage', (e) => { if (e.key === THEME_KEY) apply(getThemePreference()); });
}

/** [preference, setPreference] — any component using this re-renders when the theme changes. */
export function useTheme() {
  const [pref, setPref] = useState(getThemePreference);
  useEffect(() => {
    const onChange = (e) => setPref(e.detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return [pref, useCallback((p) => setThemePreference(p), [])];
}
