import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import { formatDate, formatStatusLabel, getStatusTextColor } from '../utils/formatters.js';

const TABS = [
  { id: 'reports', label: 'My Reports' },
  { id: 'claims', label: 'My Claims' },
  { id: 'report-status', label: 'Report Status' },
  { id: 'claim-status', label: 'Claim Status' },
  { id: 'recovered', label: 'Recovered Items' },
];

export default function MyActivityPage() {
  const { profile, fetchNotifications, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('reports');
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [busyKey, setBusyKey] = useState('');
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportsRes, claimsRes] = await Promise.all([
        api.get('/items/my'),
        api.get('/claims/my'),
      ]);
      setReports(reportsRes.data.items || []);
      setClaims(claimsRes.data.claims || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your activity.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const handleDeleteReport = async (itemId) => {
    setActionMessage('');
    setActionError('');
    setBusyKey(`delete-${itemId}`);
    try {
      const res = await api.delete(`/items/${itemId}`);
      setConfirmDeleteId(null);
      setActionMessage(res.data.message || 'Report deleted.');
      await Promise.all([loadActivity(), fetchNotifications()]);
    } catch (err) {
      setActionError(extractApiError(err, 'Could not delete report.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleCancelClaim = async (claimId) => {
    setActionMessage('');
    setActionError('');
    setBusyKey(`cancel-${claimId}`);
    try {
      const res = await api.patch(`/claims/${claimId}/cancel`);
      setConfirmCancelId(null);
      setActionMessage(res.data.message || 'Claim cancelled.');
      await Promise.all([loadActivity(), fetchNotifications()]);
    } catch (err) {
      setActionError(extractApiError(err, 'Could not cancel claim.'));
    } finally {
      setBusyKey('');
    }
  };

  const recoveredReports = reports.filter((r) => r.item_status === 'RECOVERED');
  const recoveredClaims = claims.filter((c) => c.item_status === 'RECOVERED' && c.claim_status === 'APPROVED');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">My Activity</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your submitted lost/found reports, ownership claims, moderation reviews, and recovered items.
          </p>
        </div>
        <Link
          to="/report"
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 text-center"
        >
          New Report
        </Link>
      </div>

      {profile && profile.account_status !== 'ACTIVE' && (
        <div
          className={`mt-5 p-4 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            profile.account_status === 'PENDING'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="space-y-1">
            <p className="font-semibold">
              Account Status: {formatStatusLabel(profile.account_status)}
            </p>
            <p className="text-xs">
              {profile.account_status === 'PENDING'
                ? 'Your account is awaiting administrator verification before you can submit reports or claims.'
                : 'Reporting new items and submitting claims are disabled for your current account status.'}
            </p>
            {profile.account_status !== 'PENDING' && profile.status_reason && (
              <p className="text-xs font-medium">Reason: {profile.status_reason}</p>
            )}
          </div>
          <button
            type="button"
            disabled={refreshingStatus}
            onClick={async () => {
              setRefreshingStatus(true);
              try {
                await refreshProfile();
              } finally {
                setRefreshingStatus(false);
              }
            }}
            className="px-3.5 py-2 text-xs font-medium bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg shrink-0 disabled:opacity-60"
          >
            {refreshingStatus ? 'Refreshing...' : 'Refresh Account Status'}
          </button>
        </div>
      )}

      <div className="mt-6 flex items-center gap-1 overflow-x-auto pb-2 border-b border-slate-200" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setActionError('');
            }}
            className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionMessage && (
        <div role="status" className="mt-4 p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
          {actionMessage}
        </div>
      )}
      {actionError && (
        <div role="alert" className="mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {actionError}
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading your records...</div>
        ) : error ? (
          <EmptyState
            tone="error"
            title="Could not load activity"
            description={error}
            actionLabel="Retry"
            onAction={loadActivity}
          />
        ) : activeTab === 'reports' ? (
          reports.length === 0 ? (
            <EmptyState
              title="No item reports yet"
              description="You have not submitted any lost or found reports."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {reports.map((item) => {
                const canModify =
                  item.item_status !== 'RECOVERED' &&
                  item.item_status !== 'CLOSED' &&
                  Number(item.active_claim_count) === 0;
                const isDeleting = busyKey === `delete-${item.item_id}`;
                return (
                  <div key={item.item_id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className={`font-semibold ${getStatusTextColor(item.report_type)}`}>
                          {item.report_type}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category_name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatDate(item.item_date)}</span>
                      </div>
                      <Link
                        to={`/items/${item.item_id}`}
                        className="mt-1 block font-display text-base font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {item.item_name}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">{item.location}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <Link
                        to={`/items/${item.item_id}`}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 px-3 py-1.5 border border-slate-200 rounded-lg"
                      >
                        View
                      </Link>
                      {canModify && (
                        <>
                          <Link
                            to={`/report?edit=${item.item_id}`}
                            className="text-xs font-medium text-teal-700 hover:text-teal-800 px-3 py-1.5 border border-teal-200 rounded-lg"
                          >
                            Edit
                          </Link>
                          {confirmDeleteId === item.item_id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeleteReport(item.item_id)}
                                className="text-xs font-medium text-white bg-red-700 hover:bg-red-800 px-3 py-1.5 rounded-lg disabled:opacity-60"
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs font-medium text-slate-600 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.item_id)}
                              className="text-xs font-medium text-red-700 hover:text-red-800 px-3 py-1.5 border border-red-200 rounded-lg"
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === 'claims' ? (
          claims.length === 0 ? (
            <EmptyState
              title="No ownership claims yet"
              description="When you submit a claim on a found item, it will appear here."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {claims.map((claim) => {
                const isCancelling = busyKey === `cancel-${claim.claim_id}`;
                return (
                  <div key={claim.claim_id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className={`font-semibold ${getStatusTextColor(claim.claim_status)}`}>
                          {formatStatusLabel(claim.claim_status)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{claim.category_name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatDate(claim.created_at)}</span>
                      </div>
                      <Link
                        to={`/items/${claim.item_id}`}
                        className="mt-1 block font-display text-base font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {claim.item_name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{claim.claim_description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <Link
                        to={`/items/${claim.item_id}`}
                        className="text-xs font-medium text-slate-700 px-3 py-1.5 border border-slate-200 rounded-lg"
                      >
                        View Item
                      </Link>
                      {claim.claim_status === 'PENDING' && (
                        confirmCancelId === claim.claim_id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => handleCancelClaim(claim.claim_id)}
                              className="text-xs font-medium text-white bg-red-700 hover:bg-red-800 px-3 py-1.5 rounded-lg disabled:opacity-60"
                            >
                              {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => setConfirmCancelId(null)}
                              className="text-xs font-medium text-slate-600 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(claim.claim_id)}
                            className="text-xs font-medium text-red-700 px-3 py-1.5 border border-red-200 rounded-lg hover:bg-red-50"
                          >
                            Cancel Claim
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === 'report-status' ? (
          reports.length === 0 ? (
            <EmptyState title="No reports to track" description="Submit a report to view moderation and resolution progress." />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-medium">Item</th>
                    <th className="py-3 px-4 font-medium">Moderation</th>
                    <th className="py-3 px-4 font-medium">Resolution</th>
                    <th className="py-3 px-4 font-medium">Admin Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {reports.map((item) => (
                    <tr key={item.item_id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{item.item_name}</td>
                      <td className={`py-3 px-4 font-medium ${getStatusTextColor(item.moderation_status)}`}>
                        {formatStatusLabel(item.moderation_status)}
                      </td>
                      <td className={`py-3 px-4 font-medium ${getStatusTextColor(item.item_status)}`}>
                        {formatStatusLabel(item.item_status)}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{item.moderation_reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'claim-status' ? (
          claims.length === 0 ? (
            <EmptyState title="No claims to track" description="Your submitted claims and administrator remarks will appear here." />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-medium">Item</th>
                    <th className="py-3 px-4 font-medium">Claim Status</th>
                    <th className="py-3 px-4 font-medium">Item Status</th>
                    <th className="py-3 px-4 font-medium">Admin Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {claims.map((claim) => (
                    <tr key={claim.claim_id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{claim.item_name}</td>
                      <td className={`py-3 px-4 font-medium ${getStatusTextColor(claim.claim_status)}`}>
                        {formatStatusLabel(claim.claim_status)}
                      </td>
                      <td className={`py-3 px-4 font-medium ${getStatusTextColor(claim.item_status)}`}>
                        {formatStatusLabel(claim.item_status)}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{claim.admin_remark || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : recoveredReports.length === 0 && recoveredClaims.length === 0 ? (
          <EmptyState
            title="No recovered items yet"
            description="Items confirmed as handed over and recovered will be listed here."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {recoveredReports.map((item) => (
              <div key={`rep-${item.item_id}`} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-emerald-700">Recovered Report</span>
                  <h3 className="font-display text-base font-semibold text-slate-900">{item.item_name}</h3>
                  <p className="text-xs text-slate-500">{item.location} · {formatDate(item.item_date)}</p>
                </div>
                <Link to={`/items/${item.item_id}`} className="text-sm font-medium text-teal-700">
                  View Details
                </Link>
              </div>
            ))}
            {recoveredClaims.map((claim) => (
              <div key={`clm-${claim.claim_id}`} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-emerald-700">Recovered Claim</span>
                  <h3 className="font-display text-base font-semibold text-slate-900">{claim.item_name}</h3>
                  <p className="text-xs text-slate-500">{claim.location} · {formatDate(claim.updated_at)}</p>
                </div>
                <Link to={`/items/${claim.item_id}`} className="text-sm font-medium text-teal-700">
                  View Details
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
