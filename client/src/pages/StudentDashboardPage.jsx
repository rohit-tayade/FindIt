import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Compass,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  User,
} from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import {
  formatDate,
  formatDateTime,
  formatStatusLabel,
  getStatusTextColor,
} from '../utils/formatters.js';

export default function StudentDashboardPage() {
  const {
    profile,
    refreshProfile,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/student/dashboard');
      setDashboard(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load student dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefreshStatus = async () => {
    setRefreshingStatus(true);
    setStatusFeedback('');
    try {
      const res = await refreshProfile();
      if (res?.profile) {
        setStatusFeedback(`Account status synced: ${formatStatusLabel(res.profile.account_status)}.`);
        await loadDashboard();
      } else if (res?.error) {
        setStatusFeedback(res.error);
      }
    } finally {
      setRefreshingStatus(false);
    }
  };

  if (!profile) return null;

  const isActive = profile.account_status === 'ACTIVE';
  const isPending = profile.account_status === 'PENDING';
  const stats = dashboard?.stats;
  const recentReports = dashboard?.recentReports || [];
  const recentClaims = dashboard?.recentClaims || [];
  const latestNotifications = notifications.slice(0, 5);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-teal-700">Student Portal</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {profile.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 font-mono">
            {profile.college_id} · {profile.enrollment_number} · {profile.department}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isActive ? (
            <>
              <Link
                to="/report?type=LOST"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                Report Lost Item
              </Link>
              <Link
                to="/report?type=FOUND"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                Report Found Item
              </Link>
            </>
          ) : (
            <Link
              to="/student/verification"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors"
            >
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              View Verification Status
            </Link>
          )}
        </div>
      </div>

      {/* Account verification banner */}
      <section
        aria-label="Account verification status"
        className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isActive
            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
            : isPending
            ? 'bg-amber-50 border-amber-200 text-amber-950'
            : 'bg-red-50 border-red-200 text-red-950'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isActive ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert
                className={`w-4 h-4 shrink-0 ${isPending ? 'text-amber-700' : 'text-red-700'}`}
                aria-hidden="true"
              />
            )}
            <h2 className="font-display text-sm font-semibold">
              Account Status: {formatStatusLabel(profile.account_status)}
            </h2>
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            {isActive
              ? 'Your student account is verified and active. You can report lost or found items and submit ownership claims.'
              : isPending
              ? 'Your student registration is pending administrator verification. Reporting items and claiming found belongings remain locked until approved.'
              : profile.account_status === 'REJECTED'
              ? 'Your student registration was rejected by campus administration. Reporting and claiming are disabled.'
              : `Your account is currently ${profile.account_status.toLowerCase()}. Reporting items and submitting claims are restricted.`}
          </p>
          {!isActive && !isPending && profile.status_reason && (
            <p className="text-xs font-medium pt-0.5">
              Administrator Reason: {profile.status_reason}
            </p>
          )}
          {statusFeedback && <p className="text-xs font-medium pt-0.5">{statusFeedback}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefreshStatus}
            disabled={refreshingStatus}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshingStatus ? 'Refreshing...' : 'Refresh Account Status'}
          </button>
          <Link
            to="/student/verification"
            className="px-3.5 py-2 text-xs font-medium bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            Verification Details
          </Link>
        </div>
      </section>

      {/* Quick actions */}
      <section aria-label="Quick student actions" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/"
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 flex items-start gap-3 transition-colors"
        >
          <Compass className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Explore Campus Items</h3>
            <p className="text-xs text-slate-600 mt-0.5">Search approved lost and found listings.</p>
          </div>
        </Link>

        <Link
          to={isActive ? '/report?type=LOST' : '/student/verification'}
          className={`bg-white border rounded-xl p-4 flex items-start gap-3 transition-colors ${
            isActive ? 'border-slate-200 hover:border-teal-600' : 'border-slate-200 opacity-70'
          }`}
        >
          <PlusCircle className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Report Lost Item</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {isActive ? 'Post details of a misplaced belonging.' : 'Requires active account verification.'}
            </p>
          </div>
        </Link>

        <Link
          to="/activity"
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 flex items-start gap-3 transition-colors"
        >
          <ClipboardList className="w-5 h-5 text-slate-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">My Reports &amp; Claims</h3>
            <p className="text-xs text-slate-600 mt-0.5">Edit pending reports and track claims.</p>
          </div>
        </Link>

        <Link
          to="/profile"
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 flex items-start gap-3 transition-colors"
        >
          <User className="w-5 h-5 text-slate-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Student Profile</h3>
            <p className="text-xs text-slate-600 mt-0.5">Update department, year, and mobile contact.</p>
          </div>
        </Link>
      </section>

      {/* Real DB statistics */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
          {[1, 2, 3, 4].map((slot) => (
            <div key={slot} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          tone="error"
          title="Could not load student statistics"
          description={error}
          actionLabel="Retry"
          onAction={loadDashboard}
        />
      ) : (
        <>
          <section aria-label="Student dashboard statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">My Item Reports</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats?.reports?.total_reports ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats?.reports?.pending_reports ?? 0} pending · {stats?.reports?.approved_reports ?? 0} approved · {stats?.reports?.rejected_reports ?? 0} rejected
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">My Ownership Claims</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats?.claims?.total_claims ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats?.claims?.pending_claims ?? 0} pending · {stats?.claims?.approved_claims ?? 0} approved · {stats?.claims?.rejected_claims ?? 0} rejected
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">My Recovered Items</p>
              <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                {(stats?.reports?.recovered_reports ?? 0) + (stats?.claims?.recovered_claims ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats?.reports?.recovered_reports ?? 0} reported · {stats?.claims?.recovered_claims ?? 0} claimed · {stats?.campus?.campus_recovered ?? 0} campus
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Campus Feed</p>
              <p className="mt-2 font-display text-3xl font-bold text-teal-700 tabular-nums">
                {(stats?.campus?.campus_open_lost ?? 0) + (stats?.campus?.campus_open_found ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats?.campus?.campus_open_lost ?? 0} lost · {stats?.campus?.campus_open_found ?? 0} found
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Reports */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">Recent Reports</h2>
                <Link to="/activity" className="text-xs font-medium text-teal-700 hover:underline">
                  View all
                </Link>
              </div>
              {recentReports.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  You have not submitted any lost or found reports yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentReports.map((item) => (
                    <li key={item.item_id} className="p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-semibold ${getStatusTextColor(item.report_type)}`}>
                          {item.report_type}
                        </span>
                        <span className={`font-medium ${getStatusTextColor(item.moderation_status)}`}>
                          {formatStatusLabel(item.moderation_status)}
                        </span>
                      </div>
                      <Link
                        to={`/items/${item.item_id}`}
                        className="mt-1 block text-sm font-medium text-slate-900 hover:text-teal-700 truncate"
                      >
                        {item.item_name}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.location} · {formatDate(item.item_date)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent Claims */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">Recent Claims</h2>
                <Link to="/activity" className="text-xs font-medium text-teal-700 hover:underline">
                  View all
                </Link>
              </div>
              {recentClaims.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">
                  You have not submitted any ownership claims yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentClaims.map((claim) => (
                    <li key={claim.claim_id} className="p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-semibold ${getStatusTextColor(claim.claim_status)}`}>
                          {formatStatusLabel(claim.claim_status)}
                        </span>
                        <span className="font-mono text-slate-400">{formatDate(claim.created_at)}</span>
                      </div>
                      <Link
                        to={`/items/${claim.item_id}`}
                        className="mt-1 block text-sm font-medium text-slate-900 hover:text-teal-700 truncate"
                      >
                        {claim.item_name}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {claim.admin_remark || `Item status: ${formatStatusLabel(claim.item_status)}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Persistent Notifications */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Notifications ({unreadCount})
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-teal-700 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                  <Link to="/notifications" className="text-xs font-medium text-slate-600 hover:text-slate-900">
                    All
                  </Link>
                </div>
              </div>
              {latestNotifications.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">No notifications yet.</div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {latestNotifications.map((notif) => (
                    <li
                      key={notif.notification_id}
                      className={`p-4 ${notif.is_read ? 'bg-white' : 'bg-teal-50/40'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {notif.related_item_id ? (
                          <Link
                            to={`/items/${notif.related_item_id}`}
                            onClick={() => {
                              if (!notif.is_read) {
                                markNotificationRead(notif.notification_id);
                              }
                            }}
                            className="text-xs font-semibold text-slate-900 hover:text-teal-700"
                          >
                            {notif.title}
                          </Link>
                        ) : (
                          <p className="text-xs font-semibold text-slate-900">{notif.title}</p>
                        )}
                        {!notif.is_read && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(notif.notification_id)}
                            className="text-[11px] font-medium text-teal-700 hover:underline shrink-0"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{notif.message}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1">
                        {formatDateTime(notif.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
