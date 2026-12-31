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

export default function AdminClaimsTab() {
  const [claims, setClaims] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [remarks, setRemarks] = useState({});
  const [confirmDecision, setConfirmDecision] = useState(null);

  const loadClaims = useCallback(async (q = search, status = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/claims', {
        params: { claim_status: status, search: q },
      });
      setClaims(res.data.claims || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load claims.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadClaims(search, statusFilter);
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const requestReview = (claimId, decision) => {
    setFeedback('');
    setError('');
    const remark = (remarks[claimId] || '').trim();
    if (decision === 'REJECTED' && remark.length < 3) {
      setError('Please enter an administrator remark (at least 3 characters) when rejecting a claim.');
      return;
    }
    setConfirmDecision({ claimId, decision });
  };

  const handleReview = async (claimId, decision) => {
    setFeedback('');
    setError('');
    const remark = (remarks[claimId] || '').trim();
    if (decision === 'REJECTED' && remark.length < 3) {
      setError('Please enter an administrator remark (at least 3 characters) when rejecting a claim.');
      return;
    }
    try {
      const res = await api.patch(`/admin/claims/${claimId}/review`, {
        claim_status: decision,
        admin_remark: remark,
      });
      setConfirmDecision(null);
      setFeedback(res.data.message);
      await loadClaims(search, statusFilter);
    } catch (err) {
      setError(extractApiError(err, 'Failed to review claim.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadClaims(search, statusFilter);
          }}
          className="flex-1 flex gap-2"
        >
          <input
            type="text"
            aria-label="Search ownership claims"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by item name, claimant, or College ID..."
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg">
            Search
          </button>
        </form>
        <select
          aria-label="Filter claims by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">All Claims</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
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
        <div className="py-10 text-center text-sm text-slate-500">Loading claims...</div>
      ) : claims.length === 0 ? (
        <EmptyState title="No claims to review" description="Ownership claims submitted by students will appear here." />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => (
            <div key={claim.claim_id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  {resolveImageUrl(claim.image_path) && (
                    <img
                      src={resolveImageUrl(claim.image_path)}
                      alt={claim.item_name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                    />
                  )}
                  <div className="space-y-1">
                    <span className={`text-xs font-semibold ${getStatusTextColor(claim.claim_status)}`}>
                      {formatStatusLabel(claim.claim_status)}
                    </span>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      <Link to={`/items/${claim.item_id}`} className="hover:text-teal-700 hover:underline">
                        {claim.item_name}
                      </Link>{' '}
                      <span className="font-normal text-sm text-slate-500">
                        ({claim.report_type} · {claim.category_name})
                      </span>
                    </h3>
                    <p className="text-xs text-slate-600">
                      Item Location: {claim.location} · Item Date:{' '}
                      <span className="font-mono">{formatDate(claim.item_date)}</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      Claimant: <strong className="text-slate-900">{claim.claimant_name}</strong> ({claim.claimant_college_id}
                      {claim.claimant_enrollment_number ? ` · ${claim.claimant_enrollment_number}` : ''}
                      {claim.claimant_department ? ` · ${claim.claimant_department}` : ''})
                      {claim.claimant_email ? ` · ${claim.claimant_email}` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      Reported By: {claim.reporter_name} ({claim.reporter_college_id}) · Claim Submitted{' '}
                      <span className="font-mono">{formatDate(claim.created_at)}</span>
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 shrink-0">
                  Item Status:{' '}
                  <strong className={getStatusTextColor(claim.item_status)}>
                    {formatStatusLabel(claim.item_status)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                <div>
                  <p className="text-xs font-medium text-slate-500">Claim Explanation</p>
                  <p className="mt-1 text-slate-800">{claim.claim_description}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Identifying Evidence</p>
                  <p className="mt-1 text-slate-800">{claim.evidence_description}</p>
                </div>
              </div>

              {claim.claim_status === 'PENDING' ? (
                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    aria-label={`Remark for claim ${claim.claim_id}`}
                    value={remarks[claim.claim_id] || ''}
                    onChange={(e) =>
                      setRemarks((prev) => ({ ...prev, [claim.claim_id]: e.target.value }))
                    }
                    placeholder="Administrator remark (required to reject)"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="flex flex-wrap gap-2">
                    {confirmDecision?.claimId === claim.claim_id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReview(claim.claim_id, confirmDecision.decision)}
                          className={`px-4 py-2 text-xs font-medium text-white rounded-lg ${
                            confirmDecision.decision === 'APPROVED'
                              ? 'bg-teal-700 hover:bg-teal-800'
                              : 'bg-red-700 hover:bg-red-800'
                          }`}
                        >
                          Confirm {confirmDecision.decision === 'APPROVED' ? 'Approval' : 'Rejection'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDecision(null)}
                          className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => requestReview(claim.claim_id, 'APPROVED')}
                          className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                        >
                          Approve Claim
                        </button>
                        <button
                          type="button"
                          onClick={() => requestReview(claim.claim_id, 'REJECTED')}
                          className="px-4 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                        >
                          Reject Claim
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                (claim.admin_remark || claim.reviewer_name) && (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                    {claim.reviewer_name && (
                      <p>
                        Reviewed by: <strong className="text-slate-800">{claim.reviewer_name}</strong> ({claim.reviewer_college_id})
                        {claim.reviewed_at ? ` on ${formatDateTime(claim.reviewed_at)}` : ''}
                      </p>
                    )}
                    {claim.admin_remark && <p>Administrator Remark: {claim.admin_remark}</p>}
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
