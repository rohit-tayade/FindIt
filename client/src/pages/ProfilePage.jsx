import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import { formatStatusLabel, getStatusTextColor } from '../utils/formatters.js';

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [values, setValues] = useState({
    full_name: '',
    department: '',
    academic_year: '',
    mobile: '',
  });
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (profile) {
      setValues({
        full_name: profile.full_name || '',
        department: profile.department || '',
        academic_year: profile.academic_year || '',
        mobile: profile.mobile || '',
      });
    }
  }, [profile]);

  const handleRefreshStatus = async () => {
    setError('');
    setStatusFeedback('');
    setRefreshing(true);
    try {
      const result = await refreshProfile();
      if (result?.error) {
        setError(result.error);
      } else if (result?.profile) {
        setStatusFeedback(`Account status synced: ${formatStatusLabel(result.profile.account_status)}.`);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', values);
      setSuccess(res.data.message || 'Profile updated.');
      await refreshProfile();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return null;

  const isPending = profile.account_status === 'PENDING';
  const isRestricted = ['REJECTED', 'SUSPENDED', 'DEACTIVATED'].includes(profile.account_status);
  const dashboardPath = profile.role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-teal-700">
            {profile.role === 'ADMIN' ? 'Administrator Account' : 'Student Account'}
          </p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-slate-900">Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your campus contact details. Verified institutional identifiers can only be changed by an administrator.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className={`text-sm font-semibold ${getStatusTextColor(profile.account_status)}`}>
            {formatStatusLabel(profile.account_status)}
          </span>
          <button
            type="button"
            onClick={handleRefreshStatus}
            disabled={refreshing}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {refreshing ? 'Refreshing...' : 'Refresh Account Status'}
          </button>
          <Link
            to={dashboardPath}
            className="px-3 py-1.5 text-xs font-medium text-teal-700 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
          >
            Dashboard
          </Link>
        </div>
      </div>

      {statusFeedback && (
        <div role="status" className="mt-5 p-3 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg">
          {statusFeedback}
        </div>
      )}

      {(isPending || isRestricted) && (
        <div
          className={`mt-5 p-4 rounded-xl border text-sm space-y-2 ${
            isPending
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <p className="font-semibold">
            {isPending
              ? 'Verification Pending'
              : `Account ${formatStatusLabel(profile.account_status)}`}
          </p>
          <p className="text-xs leading-relaxed">
            {isPending
              ? 'Your student registration is awaiting review by a campus administrator. Reporting lost/found items and submitting claims will unlock once your account is activated.'
              : profile.account_status === 'REJECTED'
              ? 'Your student registration was rejected by campus administration. You cannot report items or submit claims.'
              : `Your account is currently ${profile.account_status.toLowerCase()}. Reporting items and submitting claims are restricted.`}
          </p>
          {isRestricted && profile.status_reason && (
            <p className="text-xs font-medium">
              Administrator Reason: {profile.status_reason}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        {error && (
          <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="p-3.5 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-college-id" className="block text-xs font-medium text-slate-500 mb-1">
              College ID (Read-only)
            </label>
            <input
              id="profile-college-id"
              type="text"
              value={profile.college_id}
              disabled
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-100 text-slate-600 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="profile-enrollment" className="block text-xs font-medium text-slate-500 mb-1">
              Enrollment Number (Read-only)
            </label>
            <input
              id="profile-enrollment"
              type="text"
              value={profile.enrollment_number}
              disabled
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-100 text-slate-600 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profile-email" className="block text-xs font-medium text-slate-500 mb-1">
            College Email (Read-only)
          </label>
          <input
            id="profile-email"
            type="email"
            value={profile.college_email}
            disabled
            className="w-full px-3.5 py-2.5 text-sm bg-slate-100 text-slate-600 border border-slate-200 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="profile-full-name" className="block text-sm font-medium text-slate-800 mb-1">
              Full Name
            </label>
            <input
              id="profile-full-name"
              type="text"
              value={values.full_name}
              onChange={(e) => setValues((prev) => ({ ...prev, full_name: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-mobile" className="block text-sm font-medium text-slate-800 mb-1">
              Mobile Number
            </label>
            <input
              id="profile-mobile"
              type="tel"
              value={values.mobile}
              onChange={(e) => setValues((prev) => ({ ...prev, mobile: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-department" className="block text-sm font-medium text-slate-800 mb-1">
              Department
            </label>
            <input
              id="profile-department"
              type="text"
              value={values.department}
              onChange={(e) => setValues((prev) => ({ ...prev, department: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-academic-year" className="block text-sm font-medium text-slate-800 mb-1">
              Academic Year / Semester
            </label>
            <input
              id="profile-academic-year"
              type="text"
              value={values.academic_year}
              onChange={(e) => setValues((prev) => ({ ...prev, academic_year: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              required
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
