import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';
import { base44 } from '../api/base44Client';
import { cn } from '../lib/utils';
import { setDarkChrome } from '../lib/platform';
import LoginStory from '../components/login/LoginStory';
import CandleField from '../components/login/CandleField';
import { nseStatus, greeting } from '../components/login/marketStatus';
import GoogleButton, { useGoogleClientId } from '../components/login/GoogleButton';

const LAST_EMAIL = 'traide:last-email';
const DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'live.com', 'ymail.com', 'protonmail.com'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The email inside a Google ID token, for display only (the server checks the token itself). */
const tokenEmail = (jwt) => {
  try { return JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { return ''; }
};

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** "name@gmial.com" -> "name@gmail.com". Null when the address looks right. */
function suggestEmail(email) {
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain.includes('.') || DOMAINS.includes(domain)) return null;
  const best = DOMAINS.map((d) => [d, editDistance(domain, d)]).sort((x, y) => x[1] - y[1])[0];
  return best[1] > 0 && best[1] <= 2 ? `${email.slice(0, at)}@${best[0]}` : null;
}

/** Password strength in market terms. */
function strength(pw) {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 10) score++;
  if (pw.length >= 14) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 10) score = Math.min(score, 1);
  const levels = [
    ['Bear market', 'too weak'], ['Bearish', 'add length'], ['Neutral', 'getting there'],
    ['Bullish', 'strong'], ['Raging bull', 'very strong'], ['Raging bull', 'very strong'],
  ];
  return { score, label: levels[score][0], hint: pw.length < 10 ? `${10 - pw.length} more character${pw.length === 9 ? '' : 's'}` : levels[score][1] };
}

function MarketPill() {
  const [s, setS] = useState(() => nseStatus());
  useEffect(() => {
    const id = setInterval(() => setS(nseStatus()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className={cn('login-pill', `is-${s.state}`)} title="Nairobi Securities Exchange, regular trading hours">
      <span className="login-pill-dot" />
      <b>{s.label}</b>
      <span className="login-pill-sep">·</span>
      {s.detail.replace(/ EAT$/, '')}
      {s.detail.endsWith(' EAT') && <span className="login-pill-tz">EAT</span>}
    </span>
  );
}

function Field({ icon: Icon, label, children, trailing, hint }) {
  return (
    <label className="block">
      <span className="login-label">{label}</span>
      <span className="login-field">
        <Icon className="login-field-icon" aria-hidden="true" />
        {children}
        {trailing}
      </span>
      {hint}
    </label>
  );
}

export default function Login() {
  const qc = useQueryClient();
  const chart = useRef(null);
  const card = useRef(null);
  const lastTick = useRef(0);
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState(() => ({ email: localStorage.getItem(LAST_EMAIL) || '', password: '', full_name: '' }));
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [link, setLink] = useState(null); // { credential, email }: Google email matches an existing password account
  const googleId = useGoogleClientId();
  const signup = mode === 'signup' && !link;
  const suggestion = useMemo(() => suggestEmail(form.email.trim()), [form.email]);
  const pw = signup ? strength(form.password) : null;
  const energy = done ? 1 : Math.min(0.85, (form.email ? 0.25 : 0) + (form.password ? 0.2 + Math.min(form.password.length, 14) * 0.03 : 0));

  useEffect(() => {
    setDarkChrome(true);
    return () => setDarkChrome(false);
  }, []);

  const tick = () => {
    const now = performance.now();
    if (now - lastTick.current > 90) { lastTick.current = now; chart.current?.react('tick'); }
  };
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError(''); tick(); };
  const capsCheck = (e) => setCaps(!!e.getModifierState?.('CapsLock'));

  // Card tilt and edge light follow the mouse (not touch: no hover there).
  const onCardMove = (e) => {
    if (e.pointerType !== 'mouse' || reduceMotion()) return;
    const el = card.current;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--cx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--cy', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--rx', `${((0.5 - y) * 4).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`);
  };
  const onCardLeave = () => {
    card.current?.style.setProperty('--rx', '0deg');
    card.current?.style.setProperty('--ry', '0deg');
  };

  const switchMode = () => {
    setMode(signup ? 'signin' : 'signup');
    setError('');
    setShowPw(false);
  };
  const cancelLink = () => { setLink(null); setError(''); setForm((f) => ({ ...f, password: '' })); };

  const finish = async (user, email) => {
    if (remember || signup) localStorage.setItem(LAST_EMAIL, email);
    else localStorage.removeItem(LAST_EMAIL);
    setDone(true);
    chart.current?.react('rally');
    if (!reduceMotion()) await sleep(700); // let the rally play before the app opens
    qc.setQueryData(['me'], user);
    qc.invalidateQueries();
  };
  const failed = (message) => {
    setError(message);
    setShake((n) => n + 1);
    chart.current?.react('down');
    setBusy(false);
  };

  const onGoogle = async (credential) => {
    if (busy || done) return;
    setError('');
    setBusy(true);
    try {
      await finish(await base44.auth.google(credential, { remember }), tokenEmail(credential));
    } catch (err) {
      if (err.code === 'link_password') {
        setLink({ credential, email: tokenEmail(credential) });
        setForm((f) => ({ ...f, password: '' }));
        setMode('signin');
        setBusy(false);
        setError('');
      } else failed(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || done) return;
    setError('');
    setBusy(true);
    try {
      if (link) {
        // The Google sign-in token is only valid for about an hour.
        await finish(await base44.auth.google(link.credential, { remember, password: form.password }), link.email);
        return;
      }
      const email = form.email.trim();
      const user = signup
        ? await base44.auth.signup(email, form.password, form.full_name.trim())
        : await base44.auth.login(email, form.password, { remember });
      await finish(user, email);
    } catch (err) {
      if (link && err.status === 401 && err.code !== 'link_password') cancelLink(); // token expired: start over
      failed(err.message);
    }
  };

  const title = link ? 'Link your Google account' : signup ? 'Open your account' : greeting();
  const subtitle = link
    ? 'You already have an account with this email. Enter its password once; after that, Google signs you straight in.'
    : signup ? 'Your journal, analytics and NSE watchlist in one place.' : 'Sign in to your trading desk.';

  return (
    <div className="login-root">
      <div className="login-aurora" aria-hidden="true" />
      <CandleField ref={chart} />
      <div className="login-vignette" aria-hidden="true" />

      <main className="login-layout">
        <section className="login-hero">
          <LoginStory energy={energy} cue={done ? 'art' : signup ? 'risk' : 'limit'} />
          <p className="login-tagline">Journal every trade. Read every market. <span>Built for the NSE.</span></p>
        </section>

        <section className="login-side">
          <div
            ref={card}
            key={shake}
            className={cn('login-card', shake && 'login-shake', done && 'is-done')}
            onPointerMove={onCardMove}
            onPointerLeave={onCardLeave}
          >
            <div className="login-streaks" aria-hidden="true" />
            <div className="login-edge" aria-hidden="true" />

            <form onSubmit={submit} className="login-form" noValidate>
              <div className="flex flex-col items-center text-center">
                <MarketPill />
                <h1 className="login-title">{title}</h1>
                <p className="login-subtitle">{subtitle}</p>
              </div>

              <div key={link ? 'link' : mode} className="login-fields">
                {signup && (
                  <Field icon={User} label="Full name">
                    <input className="login-input" autoComplete="name" placeholder="Wanjiru Kamau" value={form.full_name} onChange={set('full_name')} />
                  </Field>
                )}

                <Field
                  icon={Mail}
                  label="Email address"
                  hint={!link && suggestion && (
                    <button type="button" className="login-suggest" onClick={() => setForm((f) => ({ ...f, email: suggestion }))}>
                      Did you mean <b>{suggestion}</b>?
                    </button>
                  )}
                >
                  <input
                    className="login-input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                    placeholder="you@example.com" required value={link ? link.email : form.email} onChange={set('email')} readOnly={!!link}
                  />
                </Field>

                <Field
                  icon={Lock}
                  label="Password"
                  trailing={(
                    <button type="button" className="login-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  )}
                  hint={(
                    <>
                      {caps && <span className="login-caps"><AlertTriangle className="h-3.5 w-3.5" />Caps Lock is on</span>}
                      {pw && (
                        <span className="login-meter" data-score={pw.score}>
                          <span className="login-meter-bars">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={cn(i < Math.max(1, pw.score) && 'on')} />)}</span>
                          <span className="login-meter-text"><b>{pw.label}</b> · {pw.hint}</span>
                        </span>
                      )}
                    </>
                  )}
                >
                  <input
                    className="login-input" type={showPw ? 'text' : 'password'} required minLength={signup ? 10 : undefined}
                    autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'At least 10 characters' : 'Your password'}
                    value={form.password} onChange={set('password')} onKeyDown={capsCheck} onKeyUp={capsCheck}
                  />
                </Field>

                {!signup && (
                  <label className="login-remember">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                    <span className="login-check" aria-hidden="true" />
                    Remember me <span className="login-muted">for 30 days</span>
                  </label>
                )}
              </div>

              {error && <p role="alert" className="login-error"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</p>}

              <button type="submit" className="login-submit" disabled={busy}>
                {done ? 'Opening your desk…' : busy ? <><Loader2 className="h-4 w-4 animate-spin" />{signup ? 'Creating account…' : 'Signing in…'}</> : <>{link ? 'Link Google and sign in' : signup ? 'Create account' : 'Sign in'}<ArrowRight className="login-submit-arrow h-4 w-4" /></>}
              </button>

              {!link && googleId && (
                <>
                  <div className="login-or"><span>or</span></div>
                  <GoogleButton clientId={googleId} text={signup ? 'signup_with' : 'signin_with'} onCredential={onGoogle} onError={setError} />
                </>
              )}

              {link ? (
                <p className="login-switch">
                  Not you? <button type="button" onClick={cancelLink}>Cancel</button>
                </p>
              ) : (
                <p className="login-switch">
                  {signup ? 'Already have an account?' : "Don't have an account yet?"}{' '}
                  <button type="button" onClick={switchMode}>{signup ? 'Sign in' : 'Sign up'}</button>
                </p>
              )}
            </form>
          </div>

          <p className="login-foot">
            <a href="/privacy">Privacy</a>
            <span>·</span>
            <a href="/terms">Terms</a>
            <span>·</span>
            Educational tool, not investment advice
          </p>
        </section>
      </main>
    </div>
  );
}
