import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { extractApiError } from '../services/api.js';

export default function StudentLoginPage() {
  const { firebaseUser, profile, loading, login, logout, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && firebaseUser && profile) {
    if (profile.role === 'ADMIN') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return (
      <Navigate
        to={profile.account_status === 'ACTIVE' ? '/student/dashboard' : '/student/verification'}
        replace
      />
    );
  }

  if (!loading && firebaseUser && !profile) {
    return <Navigate to="/student/register" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your college email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (result?.needsProfile) {
        navigate('/student/register', { replace: true });
        return;
      }
      if (result?.profile?.role === 'ADMIN') {
        await logout();
        setError('This account has Administrator privileges. Please sign in through the Admin Login portal.');
        return;
      }
      if (result?.profile?.account_status === 'ACTIVE') {
        const safeTarget =
          redirectTo && !redirectTo.startsWith('/admin') ? redirectTo : '/student/dashboard';
        navigate(safeTarget, { replace: true });
      } else {
        navigate('/student/verification', { replace: true });
      }
    } catch (err) {
      const code = err?.code;
      if (code === 'auth/too-many-requests') {
        setError('Too many failed sign-in attempts. Please wait a moment and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is not enabled in Firebase Authentication Console.');
      } else if (code?.startsWith('auth/')) {
        setError('Invalid email or password, or account does not exist.');
      } else {
        setError(extractApiError(err, err.message || 'Sign in failed.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Student Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Student Sign In</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Use your registered college email and password to access your student dashboard.
        </p>

        {!isFirebaseConfigured && (
          <div className="mt-4 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
            Firebase Authentication is not configured yet. Set <span className="font-mono">VITE_FIREBASE_*</span> variables in <span className="font-mono">client/.env</span> to enable sign-in.
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="student-login-email" className="block text-sm font-medium text-slate-800 mb-1">
              College Email
            </label>
            <input
              id="student-login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="student-login-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <Link
                to="/student/forgot-password"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="student-login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting ? 'Signing In...' : 'Sign In as Student'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 space-y-2 text-center text-sm text-slate-600">
          <p>
            New student?{' '}
            <Link to="/student/register" className="font-medium text-teal-700 hover:underline">
              Register a student account
            </Link>
          </p>
          <p className="text-xs text-slate-500">
            Campus administrator?{' '}
            <Link to="/admin/login" className="font-medium text-slate-800 hover:underline">
              Go to Admin Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
