import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Dumbbell, Lock, Mail, AlertCircle, ArrowRight, ShieldCheck, Loader2, Wifi } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [backendReady, setBackendReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noAdminConfigured, setNoAdminConfigured] = useState(false);
  const warmupDone = useRef(false);

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  // Pre-warm the Render backend the moment the login page opens.
  // We silently ping /ping (no DB hit) repeatedly until the server responds,
  // which wakes it up BEFORE the admin types their password.
  useEffect(() => {
    if (warmupDone.current) return;
    warmupDone.current = true;
    let isMounted = true;

    const warmup = async () => {
      const maxAttempts = 8;
      const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (!isMounted) return;
        try {
          await api.get('/ping', { timeout: 6000 });
          if (isMounted) setBackendReady(true);
          break;
        } catch {
          // Server still sleeping — wait 2s and retry silently
          if (attempt < maxAttempts - 1) await delay(2000);
        }
      }
      // Also fetch admin status once backend wakes up
      try {
        const res = await api.get('/auth/check-initial', { timeout: 8000 });
        if (isMounted && !res.data.has_admin) {
          setNoAdminConfigured(true);
        }
      } catch {
        // ignore
      }
    };

    warmup();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setIsWakingUp(false);
    setError(null);

    const wakeTimer = setTimeout(() => {
      setIsWakingUp(true);
    }, 4000);

    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password,
      });

      login(res.data.access_token, res.data.admin);
      navigate('/');
    } catch (err: any) {
      console.error('Login failed:', err);
      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        setError('Server is taking too long to respond. The backend may be waking up — please wait 15–20 seconds and try again.');
      } else if (err.response?.status === 404) {
        setError('Backend API not reachable. If you have not created your admin account yet, click "Create Admin Account" below.');
      } else {
        setError(err.response?.data?.detail || 'Invalid email or password. Please try again.');
      }
    } finally {
      clearTimeout(wakeTimer);
      setIsLoading(false);
      setIsWakingUp(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        {/* Brand header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-3">
            <img
              src="/logo.png"
              alt="Evolution Gym & Fitness"
              className="w-24 h-24 object-contain rounded-full shadow-2xl shadow-emerald-500/20 border-2 border-emerald-500/30 bg-slate-950 p-0.5"
            />
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            Evolution Gym &amp; Fitness <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">PRO</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">Gym Membership &amp; Fee Management System</p>
          <div className="mt-2 text-xs text-slate-400 flex flex-col items-center gap-0.5">
            <p className="text-[11px] text-slate-400">2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019</p>
            <a
              href="tel:7760024061"
              className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors mt-0.5"
            >
              📞 7760024061
            </a>
          </div>
        </div>

        {/* Initial setup notification banner */}
        {noAdminConfigured && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-bold">Initial Setup Required</p>
              <p className="text-amber-300/80 mt-0.5">
                No administrator account has been created yet. Please set up the gym administrator credentials.
              </p>
              <Link
                to="/register-initial"
                className="inline-flex items-center gap-1 font-bold text-emerald-400 hover:text-emerald-300 mt-2 text-xs"
              >
                <span>Create Administrator Account</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Login Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8">
          <div className="mb-6 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-white">Administrator Login</h3>
              <p className="text-xs text-slate-400 mt-1">Sign in with your registered gym owner email and password.</p>
            </div>
            {/* Backend status indicator */}
            <div
              title={backendReady ? 'Server is ready' : 'Connecting to server…'}
              className="flex items-center gap-1.5 shrink-0 mt-0.5"
            >
              {backendReady ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow shadow-emerald-400/50" />
                  <span className="text-[10px] text-emerald-400 font-semibold">Server Ready</span>
                </>
              ) : (
                <>
                  <Loader2 className="w-3 h-3 text-amber-400 animate-spin" />
                  <span className="text-[10px] text-amber-400 font-semibold">Connecting…</span>
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoFocus
                  placeholder="admin@fitmanagepro.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-xs text-white bg-slate-950 border border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-xs text-white bg-slate-950 border border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-bold transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50 cursor-pointer mt-6"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                  <span>{isWakingUp ? 'Waking up backend server...' : 'Verifying Credentials...'}</span>
                </>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800 text-center space-y-3">
            <div>
              <Link
                to="/register-initial"
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>First time setup? Create Admin Account</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <p className="text-[11px] text-slate-500">
              Protected by Argon2id password hashing and encrypted sessions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

