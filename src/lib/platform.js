/**
 * Where the app is running. index.html sets the classes on <html> before first paint:
 *   platform-ios | platform-android | platform-web, plus is-native (store apps) and is-standalone (installed).
 */
const cls = () => document.documentElement.classList;
export const isIOS = () => cls().contains('platform-ios');
export const isAndroid = () => cls().contains('platform-android');
export const isNative = () => cls().contains('is-native');

let forceDark = false;
let syncBars = () => {};

/**
 * The sign-in screen is always dark, whatever the theme: while it shows, the browser / status bar
 * is black with light text. Call with false to go back to following the theme.
 */
export function setDarkChrome(on) {
  forceDark = on;
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    if (on) { m.dataset.themeContent ??= m.content; m.content = '#000000'; }
    else if (m.dataset.themeContent) { m.content = m.dataset.themeContent; delete m.dataset.themeContent; }
  }
  syncBars();
}

/** Store apps: status bar follows the theme. Web: register the service worker (installable app). */
export async function initPlatform() {
  if (isNative()) {
    try {
      // Edge to edge on both platforms: the app draws behind the status bar and pads with
      // env(safe-area-inset-*). Only the colour of the bar's text and icons needs to follow the theme.
      const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
      const sync = () => {
        const dark = forceDark || cls().contains('dark');
        SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
      };
      syncBars = sync;
      sync();
      window.addEventListener('traide:themeapplied', sync);
      const { SplashScreen } = await import('@capacitor/splash-screen');
      SplashScreen.hide().catch(() => {});
    } catch (e) {
      console.warn('[platform]', e);
    }
    return;
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[sw]', e)));
  }
}
