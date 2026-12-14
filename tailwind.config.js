import colors from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';

/*
 * Theming
 * -------
 * Colours are CSS variables, switched by the `dark` class on <html>
 * (see src/lib/theme.js). Both themes are plain black-and-white; colour is
 * reserved for meaning: emerald = gain, rose = loss, amber = warning.
 *
 * The components were first written for a dark UI, so class names are
 * semantic rather than literal:
 *   slate-950  base surface       slate-100  primary text
 *   slate-900  raised / hover     slate-500  muted text
 *   slate-800  hairline border
 * Decorative hues (blue, purple, cyan…) map to the neutral "mono" scale.
 * `primary` is the main action colour (black in light, white in dark).
 * Use `neutral` / `gray` for colours that must not change with the theme.
 */

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

const THEMES = {
  light: {
    slate: ['#0a0a0a', '#171717', '#262626', '#404040', '#525252', '#737373', '#a3a3a3', '#d4d4d4', '#e5e5e5', '#f5f5f5', '#ffffff'],
    mono: ['#0a0a0a', '#171717', '#262626', '#262626', '#262626', '#262626', '#171717', '#0a0a0a', '#e5e5e5', '#f5f5f5', '#fafafa'],
    emerald: lightFrom(colors.emerald, 700),
    rose: lightFrom(colors.rose, 600),
    amber: lightFrom(colors.amber, 700),
    tokens: {
      ink: '#f6f7f8', surface: '#ffffff', 'surface-2': '#fafafa', 'surface-3': '#f5f5f5',
      primary: '#171717', 'primary-hover': '#404040', 'primary-fg': '#ffffff',
      'chart-grid': '#ececec', scrollbar: '#d4d4d4', 'scrollbar-hover': '#a3a3a3', 'shimmer-a': '#f0f0f0', 'shimmer-b': '#e6e6e6',
    },
  },
  dark: {
    slate: ['#fafafa', '#f5f5f5', '#e5e5e5', '#d4d4d4', '#a3a3a3', '#8b8b8b', '#6b6b6b', '#404040', '#2e2e2e', '#242424', '#1c1c1c'],
    mono: ['#fafafa', '#f5f5f5', '#e5e5e5', '#e5e5e5', '#e5e5e5', '#e5e5e5', '#f5f5f5', '#fafafa', '#2e2e2e', '#242424', '#1c1c1c'],
    emerald: SHADES.map((s) => colors.emerald[s]),
    rose: SHADES.map((s) => colors.rose[s]),
    amber: SHADES.map((s) => colors.amber[s]),
    tokens: {
      ink: '#121212', surface: '#1c1c1c', 'surface-2': '#212121', 'surface-3': '#262626',
      primary: '#f5f5f5', 'primary-hover': '#d4d4d4', 'primary-fg': '#171717',
      'chart-grid': '#2a2a2a', scrollbar: '#404040', 'scrollbar-hover': '#6b6b6b', 'shimmer-a': '#242424', 'shimmer-b': '#2e2e2e',
    },
  },
};

/** On white, the `-400` text shades used by the dark-era markup need to be darker. */
function lightFrom(p, text) {
  return [p[950], p[900], p[800], p[800], p[text], p[600], p[600], p[700], p[200], p[100], p[50]];
}

const channels = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

function cssVars(theme) {
  const vars = {};
  for (const name of ['slate', 'mono', 'emerald', 'rose', 'amber']) {
    theme[name].forEach((hex, i) => { vars[`--c-${name}-${SHADES[i]}`] = channels(hex); });
  }
  for (const [k, hex] of Object.entries(theme.tokens)) vars[`--c-${k}`] = channels(hex);
  return vars;
}

const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const scale = (name) => Object.fromEntries(SHADES.map((s) => [s, v(`${name}-${s}`)]));
const mono = scale('mono');

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        slate: scale('slate'),
        blue: mono, purple: mono, cyan: mono, indigo: mono, violet: mono, sky: mono, teal: mono, pink: mono, fuchsia: mono,
        emerald: scale('emerald'),
        rose: scale('rose'),
        amber: scale('amber'),
        ink: { DEFAULT: v('ink') },
        surface: { DEFAULT: v('surface'), 2: v('surface-2'), 3: v('surface-3') },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), fg: v('primary-fg') },
      },
      fontSize: {
        '2xs': ['11px', '15px'],
        xxs: ['10px', '13px'],
      },
      keyframes: {
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        flashUp: { '0%': { backgroundColor: 'rgba(16,185,129,0.18)' }, '100%': { backgroundColor: 'transparent' } },
        flashDown: { '0%': { backgroundColor: 'rgba(244,63,94,0.18)' }, '100%': { backgroundColor: 'transparent' } },
        fadeUp: { from: { opacity: 0 }, to: { opacity: 1 } },
        pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.5 } },
        shimmer: { from: { backgroundPosition: '-200% 0' }, to: { backgroundPosition: '200% 0' } },
      },
      animation: {
        marquee: 'marquee 60s linear infinite',
        flashUp: 'flashUp 900ms ease-out',
        flashDown: 'flashDown 900ms ease-out',
        fadeUp: 'fadeUp 150ms ease-out both',
        pulseDot: 'pulseDot 2s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
      },
      boxShadow: {
        glow: '0 1px 2px rgba(0,0,0,.06)',
        'glow-emerald': 'none',
        'glow-rose': 'none',
        card: '0 1px 2px rgba(16,24,40,.04)',
        pop: '0 4px 16px rgba(0,0,0,.10), 0 1px 3px rgba(0,0,0,.08)',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': { ...cssVars(THEMES.light), colorScheme: 'light' },
        ':root.dark': { ...cssVars(THEMES.dark), colorScheme: 'dark' },
      });
    }),
  ],
};
