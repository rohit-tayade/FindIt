import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { formatStatusLabel, getStatusTextColor } from '../utils/formatters.js';

export default function ProtectedRoute({
  children,
  requireAdmin = false,
  requireStudent = false,
  requireActive = false,
}) {
  const { firebaseUser, profile, loading, refreshProfile, logout } = useAuth();
  const location = useLocation();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFeedback, setRefreshFeedback] = useState('');
  const [refreshError, setRefreshError] = useState('');

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <Navigate
        to={requireAdmin ? '/admin/login' : '/student/login'}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (!profile) {
    if (requireAdmin) {
      return (
        <div className="max-w-xl mx-auto px-4 py-16">
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Administrator Profile Not Found
            </h1>
            <p className="text-sm text-slate-600">
              This Firebase account does not have an Administrator profile in the campus PostgreSQL database.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Sign Out
              </button>
              <Link
                to="/auth"
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                Back to Portals
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return <Navigate to="/student/register" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && (profile.role !== 'ADMIN' || profile.account_status !== 'ACTIVE')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600">
            You do not have active administrator permissions to access this workspace.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/student/dashboard"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Go to Student Dashboard
            </Link>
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

  if (requireStudent && profile.role !== 'STUDENT') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Student Workspace Only
          </h1>
          <p className="text-sm text-slate-600">
            You are signed in as an Administrator. Student reporting, claims, and student dashboard actions are restricted to Student accounts.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/admin/dashboard"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Return to Admin Dashboard
            </Link>
            <Link
              to="/"
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Browse Explore Feed
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (requireActive && profile.account_status !== 'ACTIVE') {
    const handleRefreshStatus = async () => {
      setRefreshing(true);
      setRefreshFeedback('');
      setRefreshError('');
      try {
        const result = await refreshProfile();
        if (result?.error) {
          setRefreshError(result.error);
        } else if (result?.profile && result.profile.account_status !== 'ACTIVE') {
          setRefreshFeedback(`Latest status: ${formatStatusLabel(result.profile.account_status)}.`);
        }
      } finally {
        setRefreshing(false);
      }
    };

    const status = profile.account_status;
    const heading =
      status === 'PENDING'
        ? 'Account Verification Pending'
        : status === 'REJECTED'
        ? 'Account Registration Rejected'
        : `Account ${formatStatusLabel(status)}`;

    const description =
      status === 'PENDING'
        ? 'Your student registration is awaiting review by a campus administrator. Once activated, you can report lost or found items and submit ownership claims.'
        : status === 'REJECTED'
        ? 'Your student registration was rejected by a campus administrator. Review the reason below or contact campus administration.'
        : `Your account is currently ${status.toLowerCase()}. Reporting items and submitting claims are restricted until an administrator reactivates your account.`;

    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-xl font-semibold text-slate-900">{heading}</h1>
            <span className={`text-xs font-semibold ${getStatusTextColor(status)}`}>
              {formatStatusLabel(status)}
            </span>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

          {status !== 'PENDING' && profile.status_reason && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              <span className="font-medium">Administrator Reason:</span> {profile.status_reason}
            </div>
          )}

          {refreshFeedback && (
            <div role="status" className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
              {refreshFeedback}
            </div>
          )}
          {refreshError && (
            <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {refreshError}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={refreshing}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {refreshing ? 'Refreshing Status...' : 'Refresh Account Status'}
            </button>
            <Link
              to="/student/verification"
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Verification Details
            </Link>
            <Link
              to="/student/dashboard"
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Student Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
