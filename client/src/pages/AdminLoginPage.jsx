import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { extractApiError } from '../services/api.js';

export default function AdminLoginPage() {
  const { firebaseUser, profile, loading, loginAdmin, logout, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && firebaseUser && profile) {
    if (profile.role === 'ADMIN' && profile.account_status === 'ACTIVE') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    const isRestrictedAdmin = profile.role === 'ADMIN';
    return (
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-red-200 rounded-xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-red-700">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <h1 className="font-display text-xl font-bold text-slate-900">
              {isRestrictedAdmin ? 'Administrator Account Not Active' : 'Administrator Access Denied'}
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isRestrictedAdmin ? (
              <>
                Your administrator account is currently{' '}
                <strong>{profile.account_status}</strong>. Only <strong>ACTIVE</strong>{' '}
                administrators can access the campus administration portal.
                {profile.status_reason ? ` Reason: ${profile.status_reason}` : ''}
              </>
            ) : (
              <>
                You are currently signed in as a <strong>Student</strong> account. Students cannot
                access the campus administrator portal.
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {!isRestrictedAdmin && (
              <Link
                to={profile.account_status === 'ACTIVE' ? '/student/dashboard' : '/student/verification'}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Go to Student Portal
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginAdmin(email, password);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      const code = err?.code;
      if (code === 'auth/too-many-requests') {
        setError('Too many failed sign-in attempts. Please wait a moment and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is not enabled in Firebase Authentication Console.');
      } else if (code?.startsWith('auth/')) {
        setError('Invalid administrator email or password.');
      } else {
        setError(extractApiError(err, err.message || 'Administrator sign in failed.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-teal-400" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Restricted Campus Portal
            </p>
            <h1 className="font-display text-lg font-bold">Administrator Sign In</h1>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <p className="text-sm text-slate-600">
            Access is verified against PostgreSQL for an active <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">ADMIN</span> role. Public registration is disabled.
          </p>

          {!isFirebaseConfigured && (
            <div className="mt-4 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
              Firebase Authentication is not configured yet. Set <span className="font-mono">VITE_FIREBASE_*</span> variables in <span className="font-mono">client/.env</span>.
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-login-email" className="block text-sm font-medium text-slate-800 mb-1">
                Administrator Email
              </label>
              <input
                id="admin-login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@college.edu"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-login-password" className="block text-sm font-medium text-slate-800 mb-1">
                Password
              </label>
              <input
                id="admin-login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Verifying Administrator Role...' : 'Sign In as Administrator'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Looking for student access?{' '}
            <Link to="/student/login" className="font-medium text-teal-700 hover:underline">
              Student Login
            </Link>
          </p>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            First-time campus setup? Run{' '}
            <span className="font-mono text-slate-600">npm run bootstrap-admin</span> on the server CLI.
          </p>
        </div>
      </div>
    </div>
  );
}
