import React, { useState } from 'react';
import BrandLogo from '@/components/BrandLogo';
import { useAuth } from '@/lib/AuthContext';
import { AlertCircle, Loader2, Eye, EyeOff, Activity } from 'lucide-react';

export default function LoginPage() {
  const { signIn, signUp, authError } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' or 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signupSuccess, setSignupSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        await signUp(email, password, { full_name: fullName });
        setSignupSuccess(true);
      } else {
        await signIn(email, password);
        // Auth state change will handle redirect
      }
    } catch (err) {
      console.error('[Login] Error:', err);
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (signupSuccess) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-[#0d1117] border border-slate-800 rounded-sm p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-emerald-950/40 border border-emerald-800/50 flex items-center justify-center">
              <Activity className="w-6 h-6 text-emerald-400" />
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Check Your Email</h2>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">
              We've sent a confirmation link to <strong className="text-slate-300">{email}</strong>. 
              Click the link to verify your account and get started.
            </p>
            <button
              onClick={() => { setSignupSuccess(false); setMode('login'); }}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-full mb-4">
            <BrandLogo className="w-56 h-auto" />
          </div>
        </div>

        {/* Auth Form */}
        <div className="bg-[#0d1117] border border-slate-800 rounded-sm p-8">
          <div className="mb-6">
            <h1 className="text-lg font-bold text-white">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? 'Access your trading command center'
                : 'Set up your institutional-grade trading environment'}
            </p>
          </div>

          {/* Error */}
          {(error || authError) && (
            <div className="flex items-center gap-2 bg-rose-950/30 border border-rose-900/40 rounded-sm px-4 py-3 mb-5">
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
              <span className="text-xs text-rose-300">{error || authError?.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full bg-[#080a0f] border border-slate-800 rounded-sm px-4 py-2.5 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-600 transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="trader@example.com"
                required
                className="w-full bg-[#080a0f] border border-slate-800 rounded-sm px-4 py-2.5 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-600 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-600 uppercase tracking-widest mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full bg-[#080a0f] border border-slate-800 rounded-sm px-4 py-2.5 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-600 transition-colors pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm font-medium rounded-sm transition-all"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading
                ? (mode === 'login' ? 'Signing in...' : 'Creating account...')
                : (mode === 'login' ? 'Sign In' : 'Create Account')
              }
            </button>
          </form>

          {/* Toggle mode */}
          <div className="mt-6 pt-5 border-t border-slate-800/60 text-center">
            <span className="text-xs text-slate-600">
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
            </span>
            <button
              onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}
              className="text-xs text-blue-400 hover:text-blue-300 ml-2 transition-colors"
            >
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        </div>

        <p className="text-center text-[10px] text-slate-800 mt-6">
          Institutional-grade trading analytics platform
        </p>
      </div>
    </div>
  );
}
