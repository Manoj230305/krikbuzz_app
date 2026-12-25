import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../services/api';

const ADMIN_DEFAULT_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || 'admin@krikbuzz.live';
const ADMIN_DEFAULT_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'Admin@12345';

export function Login({ isAdminLogin = false }) {
  const { login, isAuthenticated, isAdmin } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(isAdminLogin ? ADMIN_DEFAULT_EMAIL : '');
  const [password, setPassword] = useState(isAdminLogin ? ADMIN_DEFAULT_PASSWORD : '');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAdminLogin) {
      if (isAuthenticated && isAdmin) {
        navigate('/admin', { replace: true });
        return;
      }
      setEmail(ADMIN_DEFAULT_EMAIL);
      setPassword(ADMIN_DEFAULT_PASSWORD);
      setError('');
    } else {
      setEmail('');
      setPassword('');
      setError('');
    }
  }, [isAdminLogin, isAuthenticated, isAdmin, navigate]);

  const from = location.state?.from || '/match/demo';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (isAdminLogin && user.role !== 'admin') {
        setError('This account does not have administrator privileges.');
        return;
      }
      addToast({
        type: 'success',
        title: `Welcome back, ${user.name}!`,
      });
      navigate(user.role === 'admin' ? '/admin' : from, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8 px-1 sm:px-0">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
        <div className="flex items-center gap-3 mb-6">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm ${
              isAdminLogin ? 'bg-amber-500' : 'bg-blue-600'
            }`}
          >
            {isAdminLogin ? <Shield className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              {isAdminLogin ? 'Admin Console Sign In' : 'Sign In to Krikbuzz Live'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAdminLogin
                ? 'Demo admin credentials pre-filled — click Sign In to continue'
                : 'Predict overs, chat live, and ask AI'}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#243252] dark:bg-[#0d1527] dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-400 dark:focus:bg-[#131d35]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pr-10 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#243252] dark:bg-[#0d1527] dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-400 dark:focus:bg-[#131d35]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:from-blue-500 hover:to-blue-400 disabled:opacity-50 transition-all cursor-pointer"
          >
            {submitting
              ? 'Signing In...'
              : isAdminLogin
                ? 'Login as Admin'
                : 'Sign In'}
          </button>
        </form>

        {isAdminLogin ? (
          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            Not an administrator?{' '}
            <Link to="/login" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
              Go to fan sign in
            </Link>
          </p>
        ) : (
          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            New to Krikbuzz Live?{' '}
            <Link to="/signup" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
              Create a fan account
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
