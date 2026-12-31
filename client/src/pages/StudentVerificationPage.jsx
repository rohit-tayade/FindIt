import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime, formatStatusLabel, getStatusTextColor } from '../utils/formatters.js';

export default function StudentVerificationPage() {
  const { profile, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  if (!profile) return null;

  const status = profile.account_status;
  const isActive = status === 'ACTIVE';
  const isPending = status === 'PENDING';
  const isRejected = status === 'REJECTED';

  const handleRefreshStatus = async () => {
    setRefreshing(true);
    setFeedback('');
    setError('');
    try {
      const result = await refreshProfile();
      if (result?.error) {
        setError(result.error);
      } else if (result?.profile) {
        setFeedback(
          `Latest status from server: ${formatStatusLabel(result.profile.account_status)}.`
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-3">
            {isActive ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
            ) : isPending ? (
              <Clock className="w-6 h-6 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-6 h-6 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {isActive
                  ? 'Student Account Verified'
                  : isPending
                  ? 'Account Verification Pending'
                  : isRejected
                  ? 'Account Registration Rejected'
                  : `Account ${formatStatusLabel(status)}`}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {isActive
                  ? 'Your campus student registration has been approved by administration.'
                  : isPending
                  ? 'Your registration has been saved in the campus database and is awaiting administrator review.'
                  : isRejected
                  ? 'Your student registration was rejected by a campus administrator.'
                  : `Your student account is currently ${status.toLowerCase()}.`}
              </p>
            </div>
          </div>

          <span className={`text-sm font-semibold shrink-0 ${getStatusTextColor(status)}`}>
            {formatStatusLabel(status)}
          </span>
        </div>

        {!isActive && !isPending && profile.status_reason && (
          <div className="p-4 text-sm text-red-900 bg-red-50 border border-red-200 rounded-lg">
            <p className="font-semibold">Administrator Reason</p>
            <p className="mt-1">{profile.status_reason}</p>
          </div>
        )}

        {feedback && (
          <div role="status" className="p-3.5 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg">
            {feedback}
          </div>
        )}
        {error && (
          <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div>
            <dt className="text-xs text-slate-500">Full Name</dt>
            <dd className="font-medium text-slate-900 mt-0.5">{profile.full_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">College Email</dt>
            <dd className="font-medium text-slate-900 mt-0.5">{profile.college_email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">College ID</dt>
            <dd className="font-mono text-slate-900 mt-0.5">{profile.college_id}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Enrollment Number</dt>
            <dd className="font-mono text-slate-900 mt-0.5">{profile.enrollment_number}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Department &amp; Year</dt>
            <dd className="font-medium text-slate-900 mt-0.5">
              {profile.department} · {profile.academic_year}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Last Updated</dt>
            <dd className="font-mono text-xs text-slate-700 mt-0.5">
              {formatDateTime(profile.updated_at || profile.created_at)}
            </dd>
          </div>
        </dl>

        <div className="text-xs text-slate-600 leading-relaxed">
          {isActive
            ? 'You have full access to report lost or found items and submit ownership claims across campus.'
            : 'While your account is not ACTIVE, you can still browse approved Explore listings and update your profile contact details, but reporting items and submitting claims remain locked.'}
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRefreshStatus}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing Status...' : 'Refresh Account Status'}
          </button>

          <Link
            to="/student/dashboard"
            className="px-4 py-2.5 text-sm font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            Go to Student Dashboard
          </Link>

          <Link
            to="/profile"
            className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            View Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
