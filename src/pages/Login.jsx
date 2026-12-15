import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, Button, Input, Field } from '../components/ui';
import { base44 } from '../api/base44Client';

export default function Login() {
  const qc = useQueryClient();
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ email: '', password: '', full_name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const signup = mode === 'signup';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = signup
        ? await base44.auth.signup(form.email, form.password, form.full_name)
        : await base44.auth.login(form.email, form.password);
      qc.setQueryData(['me'], user);
      qc.invalidateQueries();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <form onSubmit={submit} className="space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>
            </span>
            <div>
              <h1 className="text-lg font-semibold">TRAIDE Markets</h1>
              <p className="text-sm opacity-70">{signup ? 'Create your account' : 'Sign in to your account'}</p>
            </div>
          </div>
          {signup && (
            <Field label="Full name"><Input autoComplete="name" value={form.full_name} onChange={set('full_name')} /></Field>
          )}
          <Field label="Email"><Input type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></Field>
          <Field label="Password" hint={signup ? 'At least 10 characters.' : undefined}>
            <Input type="password" required minLength={signup ? 10 : undefined} autoComplete={signup ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
          </Field>
          {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
          <Button type="submit" variant="primary" className="w-full" loading={busy}>{signup ? 'Create account' : 'Sign in'}</Button>
          <button type="button" className="w-full text-center text-sm opacity-70 hover:opacity-100" onClick={() => { setMode(signup ? 'signin' : 'signup'); setError(''); }}>
            {signup ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
        </form>
      </Card>
      <a href="/privacy" className="mt-4 text-xs opacity-60 hover:opacity-100">Privacy policy</a>
    </div>
  );
}
