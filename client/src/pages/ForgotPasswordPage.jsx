import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const { resetPassword, isFirebaseConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Enter a valid college email address.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(email);
      setSuccess(
        'If a registered account matches that email, a password reset link has been sent via Firebase Authentication.'
      );
      setEmail('');
    } catch (err) {
      const code = err?.code;
      if (code === 'auth/too-many-requests') {
        setError('Too many reset requests. Please wait a few minutes and try again.');
      } else if (code === 'auth/invalid-email') {
        setError('Enter a valid email address.');
      } else {
        setError(err.message || 'Unable to send password reset email.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Student Account Recovery
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Reset Password</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your registered college email address to receive a Firebase password reset link.
        </p>

        {!isFirebaseConfigured && (
          <div className="mt-4 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
            Firebase Authentication is not configured in <span className="font-mono">client/.env</span>.
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mt-4 p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-800 mb-1">
              College Email
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Remembered your password?{' '}
          <Link to="/student/login" className="font-medium text-teal-700 hover:underline">
            Back to Student Login
          </Link>
        </p>
      </div>
    </div>
  );
}
