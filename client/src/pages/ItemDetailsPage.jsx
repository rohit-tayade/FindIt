import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, ImageOff, MapPin, Tag, UserCheck } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import {
  formatDate,
  formatStatusLabel,
  getStatusTextColor,
  resolveImageUrl,
} from '../utils/formatters.js';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const { firebaseUser, profile, fetchNotifications, refreshProfile } = useAuth();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageError, setImageError] = useState(false);

  const [claimDescription, setClaimDescription] = useState('');
  const [evidenceDescription, setEvidenceDescription] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/items/${id}`);
      setItem(res.data.item);
    } catch (err) {
      setError(extractApiError(err, 'Item report could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  const handleClaimSubmit = async (event) => {
    event.preventDefault();
    setClaimError('');
    setClaimSuccess('');

    if (claimDescription.trim().length < 10) {
      setClaimError('Please provide at least 10 characters explaining why this item belongs to you.');
      return;
    }
    if (evidenceDescription.trim().length < 5) {
      setClaimError('Please include specific identifying details or evidence.');
      return;
    }

    setClaimSubmitting(true);
    try {
      const res = await api.post('/claims', {
        item_id: Number(id),
        claim_description: claimDescription.trim(),
        evidence_description: evidenceDescription.trim(),
      });
      setClaimSuccess(res.data.message || 'Claim submitted successfully.');
      setClaimDescription('');
      setEvidenceDescription('');
      await Promise.all([loadItem(), fetchNotifications()]);
    } catch (err) {
      setClaimError(extractApiError(err, 'Unable to submit ownership claim.'));
    } finally {
      setClaimSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          tone="error"
          title="Item Unavailable"
          description={error || 'This item report does not exist or is no longer available.'}
          actionLabel="Retry"
          onAction={loadItem}
        />
      </div>
    );
  }

  const imageUrl = resolveImageUrl(item.image_path);
  const isOwner = profile && Number(profile.user_id) === Number(item.user_id);
  const isAdmin = profile?.role === 'ADMIN';
  const isClaimableFoundItem =
    item.moderation_status === 'APPROVED' &&
    item.report_type === 'FOUND' &&
    (item.item_status === 'OPEN' || item.item_status === 'CLAIM_PENDING');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Explore
      </Link>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 bg-slate-100 flex items-center justify-center min-h-[300px]">
          {imageUrl && !imageError ? (
            <img
              src={imageUrl}
              alt={item.item_name}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full max-h-[480px] object-cover"
            />
          ) : (
            <div className="py-16 px-6 text-center text-slate-400">
              <ImageOff className="w-10 h-10 mx-auto mb-2 stroke-[1.5]" aria-hidden="true" />
              <p className="text-sm text-slate-500">No photograph provided for this report</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
              <span className={`font-semibold ${getStatusTextColor(item.report_type)}`}>
                {item.report_type === 'LOST' ? 'Lost Item' : 'Found Item'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{item.category_name}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${getStatusTextColor(item.item_status)}`}>
                {formatStatusLabel(item.item_status)}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {item.item_name}
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {item.description}
            </p>

            {(isOwner || isAdmin) && item.moderation_reason && (
              <div className="mt-4 p-3 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <span className="font-semibold">Administrator Moderation Note:</span> {item.moderation_reason}
              </div>
            )}

            <dl className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Campus Location
                </dt>
                <dd className="mt-1 font-medium text-slate-900">{item.location}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Date Reported / Observed
                </dt>
                <dd className="mt-1 font-mono text-slate-900">{formatDate(item.item_date)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  Moderation Status
                </dt>
                <dd className={`mt-1 font-medium ${getStatusTextColor(item.moderation_status)}`}>
                  {formatStatusLabel(item.moderation_status)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Reported By
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {item.reporter_name} ({item.reporter_department})
                  {isAdmin && item.reporter_college_id && (
                    <span className="block text-xs font-mono text-slate-500">
                      ID: {item.reporter_college_id}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            {isOwner ? (
              <div className="text-sm text-slate-600">
                This is your report. Manage edits, deletions, or status updates in{' '}
                <Link to="/activity" className="font-medium text-teal-700 hover:underline">
                  My Activity
                </Link>
                .
              </div>
            ) : !isClaimableFoundItem ? (
              <div className="text-sm text-slate-600">
                {item.item_status === 'RECOVERED'
                  ? 'This item has already been handed over and marked recovered.'
                  : item.report_type === 'LOST'
                  ? 'This is a lost-item notice. If you found this item, submit a Found Item report so administration can match and verify ownership.'
                  : 'This listing is currently not accepting new claims.'}
              </div>
            ) : !firebaseUser || !profile ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  Sign in with a verified student account to claim this found item.
                </p>
                <Link
                  to="/student/login"
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg text-center whitespace-nowrap shrink-0"
                >
                  Student Sign In to Claim
                </Link>
              </div>
            ) : profile.role === 'ADMIN' ? (
              <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  Signed in as Administrator. Review and decide ownership claims in the Admin Dashboard.
                </span>
                <Link
                  to="/admin/dashboard"
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0"
                >
                  Open Admin Dashboard
                </Link>
              </div>
            ) : profile.account_status !== 'ACTIVE' ? (
              <div
                className={`text-sm rounded-lg border p-3.5 space-y-2 ${
                  profile.account_status === 'PENDING'
                    ? 'text-amber-900 bg-amber-50 border-amber-200'
                    : 'text-red-900 bg-red-50 border-red-200'
                }`}
              >
                <p>
                  Your account is currently <span className="font-semibold">{formatStatusLabel(profile.account_status).toLowerCase()}</span>. Active administrator verification is required before submitting claims.
                </p>
                {profile.account_status !== 'PENDING' && profile.status_reason && (
                  <p className="text-xs font-medium">Reason: {profile.status_reason}</p>
                )}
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
                  className="px-3 py-1.5 text-xs font-medium bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-md disabled:opacity-60"
                >
                  {refreshingStatus ? 'Refreshing Status...' : 'Refresh Account Status'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-4">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Submit Ownership Claim
                </h2>

                {claimError && (
                  <div role="alert" className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {claimError}
                  </div>
                )}
                {claimSuccess && (
                  <div role="status" className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                    {claimSuccess}{' '}
                    <Link to="/activity" className="font-medium underline ml-1">
                      View in My Activity
                    </Link>
                  </div>
                )}

                <div>
                  <label htmlFor="claim-description" className="block text-xs font-medium text-slate-700 mb-1">
                    Claim Explanation
                  </label>
                  <textarea
                    id="claim-description"
                    rows={3}
                    value={claimDescription}
                    onChange={(e) => setClaimDescription(e.target.value)}
                    placeholder="Describe when and where you lost this item..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="evidence-description" className="block text-xs font-medium text-slate-700 mb-1">
                    Identifying Proof / Private Details
                  </label>
                  <textarea
                    id="evidence-description"
                    rows={2}
                    value={evidenceDescription}
                    onChange={(e) => setEvidenceDescription(e.target.value)}
                    placeholder="Serial number, wallpaper, stickers, lock-screen text, or contents inside..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={claimSubmitting}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {claimSubmitting ? 'Submitting Claim...' : 'Submit Ownership Claim'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
