import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import api, { extractApiError } from '../../services/api.js';
import {
  formatDate,
  formatDateTime,
  formatStatusLabel,
  getStatusTextColor,
  resolveImageUrl,
} from '../../utils/formatters.js';

export default function AdminReportsTab() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [moderationStatus, setModerationStatus] = useState('ALL');
  const [reportType, setReportType] = useState('ALL');
  const [itemStatus, setItemStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reasons, setReasons] = useState({});
  const [confirmAction, setConfirmAction] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadReports = useCallback(
    async (overrides = {}) => {
      const activeSearch = overrides.search !== undefined ? overrides.search : search;
      const activeMod = overrides.moderationStatus !== undefined ? overrides.moderationStatus : moderationStatus;
      const activeType = overrides.reportType !== undefined ? overrides.reportType : reportType;
      const activeStatus = overrides.itemStatus !== undefined ? overrides.itemStatus : itemStatus;

      setLoading(true);
      setError('');
      try {
        const res = await api.get('/admin/items', {
          params: {
            search: activeSearch,
            moderation_status: activeMod,
            report_type: activeType,
            item_status: activeStatus,
          },
        });
        setItems(res.data.items || []);
      } catch (err) {
        setError(extractApiError(err, 'Unable to load reports.'));
      } finally {
        setLoading(false);
      }
    },
    [search, moderationStatus, reportType, itemStatus]
  );

  useEffect(() => {
    loadReports();
  }, [moderationStatus, reportType, itemStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInspect = async (itemId) => {
    setDetailLoading(true);
    setError('');
    try {
      const res = await api.get(`/admin/items/${itemId}`);
      setSelectedDetail(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load full report details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshAfterMutation = async (itemId) => {
    const tasks = [loadReports()];
    if (selectedDetail?.item?.item_id === itemId) {
      tasks.push(handleInspect(itemId));
    }
    await Promise.all(tasks);
  };

  const handleModerate = async (itemId, decision) => {
    setFeedback('');
    setError('');
    const reason = (reasons[itemId] || '').trim();
    if (decision === 'REJECTED' && reason.length < 3) {
      setError('Please enter a moderation rejection reason (at least 3 characters).');
      return;
    }
    try {
      const res = await api.patch(`/admin/items/${itemId}/moderate`, {
        moderation_status: decision,
        reason,
      });
      setConfirmAction(null);
      setFeedback(res.data.message);
      await refreshAfterMutation(itemId);
    } catch (err) {
      setError(extractApiError(err, 'Failed to moderate report.'));
    }
  };

  const handleConfirmRecovery = async (itemId) => {
    setFeedback('');
    setError('');
    try {
      const res = await api.patch(`/admin/items/${itemId}/recover`);
      setConfirmAction(null);
      setFeedback(res.data.message);
      await refreshAfterMutation(itemId);
    } catch (err) {
      setError(extractApiError(err, 'Failed to mark item recovered.'));
    }
  };

  const handleUpdateItemStatus = async (itemId, nextStatus) => {
    setFeedback('');
    setError('');
    try {
      const res = await api.patch(`/admin/items/${itemId}/status`, {
        item_status: nextStatus,
      });
      setConfirmAction(null);
      setFeedback(res.data.message || `Item status updated to ${formatStatusLabel(nextStatus)}.`);
      await refreshAfterMutation(itemId);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update item resolution status.'));
    }
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    moderationStatus !== 'ALL' ||
    reportType !== 'ALL' ||
    itemStatus !== 'ALL';

  const handleClearFilters = () => {
    setSearch('');
    setModerationStatus('ALL');
    setReportType('ALL');
    setItemStatus('ALL');
    loadReports({
      search: '',
      moderationStatus: 'ALL',
      reportType: 'ALL',
      itemStatus: 'ALL',
    });
  };

  const renderItemActions = (item) => (
    <div className="flex flex-wrap gap-1.5">
      {item.moderation_status !== 'APPROVED' && (
        <button
          type="button"
          onClick={() => handleModerate(item.item_id, 'APPROVED')}
          className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
        >
          Approve
        </button>
      )}
      {item.moderation_status !== 'REJECTED' && item.item_status !== 'RECOVERED' && (
        confirmAction?.itemId === item.item_id && confirmAction?.type === 'REJECT' ? (
          <>
            <button
              type="button"
              onClick={() => handleModerate(item.item_id, 'REJECTED')}
              className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded"
            >
              Confirm Reject
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError('');
              const reason = (reasons[item.item_id] || '').trim();
              if (reason.length < 3) {
                setError('Please enter a moderation rejection reason (at least 3 characters).');
                return;
              }
              setConfirmAction({ itemId: item.item_id, type: 'REJECT' });
            }}
            className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded"
          >
            Reject
          </button>
        )
      )}
      {item.moderation_status === 'APPROVED' &&
        (item.item_status === 'OPEN' || item.item_status === 'CLAIM_PENDING') && (
          <>
            {confirmAction?.itemId === item.item_id && confirmAction?.type === 'RECOVER' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleConfirmRecovery(item.item_id)}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded"
                >
                  Confirm Recovered
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction({ itemId: item.item_id, type: 'RECOVER' })}
                className="px-2.5 py-1 text-xs font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded"
              >
                Confirm Handover (Recovered)
              </button>
            )}
            {confirmAction?.itemId === item.item_id && confirmAction?.type === 'CLOSE' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleUpdateItemStatus(item.item_id, 'CLOSED')}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 rounded"
                >
                  Confirm Close
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAction({ itemId: item.item_id, type: 'CLOSE' })}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded"
              >
                Close Report
              </button>
            )}
          </>
        )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadReports();
          }}
          className="flex-1 flex gap-2"
        >
          <input
            type="text"
            aria-label="Search reports"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by item, location, or reporter..."
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg">
            Search
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by moderation status"
            value={moderationStatus}
            onChange={(e) => setModerationStatus(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Moderation</option>
            <option value="PENDING">Pending Moderation</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select
            aria-label="Filter by report type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Types</option>
            <option value="LOST">Lost</option>
            <option value="FOUND">Found</option>
          </select>
          <select
            aria-label="Filter by resolution status"
            value={itemStatus}
            onChange={(e) => setItemStatus(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Resolutions</option>
            <option value="OPEN">Open</option>
            <option value="CLAIM_PENDING">Claim Pending</option>
            <option value="RECOVERED">Recovered</option>
            <option value="CLOSED">Closed</option>
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div role="status" className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading reports...</div>
      ) : items.length === 0 ? (
        <EmptyState title="No reports found" description="Submitted lost and found reports will appear here." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-medium">Item</th>
                <th className="py-3 px-4 font-medium">Reporter</th>
                <th className="py-3 px-4 font-medium">Moderation</th>
                <th className="py-3 px-4 font-medium">Resolution</th>
                <th className="py-3 px-4 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item) => (
                <tr key={item.item_id} className="align-top">
                  <td className="py-3.5 px-4">
                    <Link
                      to={`/items/${item.item_id}`}
                      className="font-medium text-slate-900 hover:text-teal-700"
                    >
                      {item.item_name}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.report_type} · {item.category_name} · {item.location}
                    </p>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">
                      {formatDate(item.item_date)} · {item.claim_count} claims
                      {item.image_path ? ' · Photo attached' : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-medium text-slate-900">{item.reporter_name}</div>
                    <div className="font-mono text-slate-500">{item.reporter_college_id}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`font-medium ${getStatusTextColor(item.moderation_status)}`}>
                      {formatStatusLabel(item.moderation_status)}
                    </span>
                    {item.moderation_reason && (
                      <p className="text-xs text-slate-500 mt-1 max-w-[180px]">{item.moderation_reason}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`font-medium ${getStatusTextColor(item.item_status)}`}>
                      {formatStatusLabel(item.item_status)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 space-y-2">
                    <input
                      type="text"
                      aria-label={`Moderation reason for ${item.item_name}`}
                      value={reasons[item.item_id] || ''}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [item.item_id]: e.target.value }))
                      }
                      placeholder="Note / rejection reason"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {renderItemActions(item)}
                      <button
                        type="button"
                        onClick={() => handleInspect(item.item_id)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded"
                      >
                        Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detailLoading && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
          Loading full report inspection...
        </div>
      )}

      {!detailLoading && selectedDetail && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Report Inspection: {selectedDetail.item.item_name}
                </h2>
                <span className={`text-xs font-semibold ${getStatusTextColor(selectedDetail.item.moderation_status)}`}>
                  {formatStatusLabel(selectedDetail.item.moderation_status)}
                </span>
                <span className={`text-xs font-semibold ${getStatusTextColor(selectedDetail.item.item_status)}`}>
                  {formatStatusLabel(selectedDetail.item.item_status)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {selectedDetail.item.report_type} · {selectedDetail.item.category_name} · {selectedDetail.item.location} ·{' '}
                <span className="font-mono">{formatDate(selectedDetail.item.item_date)}</span>
              </p>
              <p className="text-xs text-slate-500">
                Reported {formatDateTime(selectedDetail.item.created_at)}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={`/items/${selectedDetail.item.item_id}`}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Open Public Item View
              </Link>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Full Item Description
                </h3>
                <p className="mt-1.5 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {selectedDetail.item.description}
                </p>
              </div>
              {selectedDetail.item.moderation_reason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
                  <strong>Moderation Reason:</strong> {selectedDetail.item.moderation_reason}
                </div>
              )}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs space-y-1">
                <p className="font-semibold text-slate-900">Reporter Details</p>
                <p className="text-slate-700">
                  {selectedDetail.item.reporter_name} ({selectedDetail.item.reporter_college_id} ·{' '}
                  {selectedDetail.item.reporter_enrollment_number})
                </p>
                <p className="text-slate-600">
                  {selectedDetail.item.reporter_department} · {selectedDetail.item.reporter_academic_year} · Account:{' '}
                  {selectedDetail.item.reporter_account_status}
                </p>
                <p className="text-slate-600">
                  Email: {selectedDetail.item.reporter_email} · Mobile: {selectedDetail.item.reporter_mobile}
                </p>
              </div>
            </div>

            <div>
              {resolveImageUrl(selectedDetail.item.image_path) ? (
                <img
                  src={resolveImageUrl(selectedDetail.item.image_path)}
                  alt={selectedDetail.item.item_name}
                  referrerPolicy="no-referrer"
                  className="w-full h-56 object-cover rounded-lg border border-slate-200 bg-slate-100"
                />
              ) : (
                <div className="w-full h-56 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  No photograph uploaded
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Associated Claims ({selectedDetail.claims.length})
              </h3>
              {selectedDetail.claims.length === 0 ? (
                <p className="text-xs text-slate-500">No ownership claims submitted for this report.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedDetail.claims.map((c) => (
                    <li key={c.claim_id} className="p-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {c.claimant_name} ({c.claimant_college_id})
                        </span>
                        <span className={`font-mono font-medium ${getStatusTextColor(c.claim_status)}`}>
                          {formatStatusLabel(c.claim_status)}
                        </span>
                      </div>
                      <p className="text-slate-600">{c.claim_description}</p>
                      <p className="text-slate-500">Evidence: {c.evidence_description}</p>
                      {c.reviewer_name && (
                        <p className="text-slate-500">
                          Reviewed by: {c.reviewer_name} ({c.reviewer_college_id})
                          {c.reviewed_at ? ` · ${formatDateTime(c.reviewed_at)}` : ''}
                        </p>
                      )}
                      {c.admin_remark && <p className="text-slate-500">Remark: {c.admin_remark}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Report Moderation &amp; Resolution History ({selectedDetail.history.length})
              </h3>
              {selectedDetail.history.length === 0 ? (
                <p className="text-xs text-slate-500">No audit entries logged for this report yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedDetail.history.map((entry) => (
                    <li key={entry.audit_id} className="p-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">{entry.action}</span>
                        <span className="font-mono text-slate-400">{formatDateTime(entry.created_at)}</span>
                      </div>
                      <p className="text-slate-600">
                        By: {entry.actor_name ? `${entry.actor_name} (${entry.actor_college_id})` : 'System'}
                      </p>
                      {(entry.old_data || entry.new_data) && (
                        <p className="font-mono text-[11px] text-slate-500 break-all">
                          {entry.old_data ? `Old: ${JSON.stringify(entry.old_data)} ` : ''}
                          {entry.new_data ? `New: ${JSON.stringify(entry.new_data)}` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
