import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import api, { extractApiError } from '../../services/api.js';
import {
  formatDate,
  formatDateTime,
  formatStatusLabel,
  getStatusTextColor,
} from '../../utils/formatters.js';

export default function AdminStudentsTab() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [reasonById, setReasonById] = useState({});
  const [confirmAction, setConfirmAction] = useState(null);
  const [editProfile, setEditProfile] = useState(null);

  const loadStudents = useCallback(async (q = search, status = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/students', { params: { search: q, status } });
      setStudents(res.data.students || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load students.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadStudents(search, statusFilter);
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleViewDetail = async (studentId) => {
    try {
      const res = await api.get(`/admin/students/${studentId}`);
      setSelectedDetail(res.data);
      setEditProfile({
        user_id: res.data.student.user_id,
        full_name: res.data.student.full_name,
        department: res.data.student.department,
        academic_year: res.data.student.academic_year,
        mobile: res.data.student.mobile,
      });
    } catch (err) {
      setError(extractApiError(err, 'Unable to fetch student details.'));
    }
  };

  const requestStatusChange = (studentId, nextStatus) => {
    setFeedback('');
    setError('');
    const reason = (reasonById[studentId] || '').trim();
    if (nextStatus !== 'ACTIVE' && reason.length < 3) {
      setError('Please enter a reason (at least 3 characters) before rejecting, suspending, or deactivating an account.');
      return;
    }
    if (nextStatus === 'ACTIVE') {
      handleStatusChange(studentId, nextStatus);
      return;
    }
    setConfirmAction({ studentId, nextStatus });
  };

  const handleStatusChange = async (studentId, nextStatus) => {
    setFeedback('');
    setError('');
    const reason = (reasonById[studentId] || '').trim();
    if (nextStatus !== 'ACTIVE' && reason.length < 3) {
      setError('Please enter a reason (at least 3 characters) before rejecting, suspending, or deactivating an account.');
      return;
    }
    try {
      const res = await api.patch(`/admin/students/${studentId}/status`, {
        account_status: nextStatus,
        reason,
      });
      setConfirmAction(null);
      setFeedback(res.data.message);
      setReasonById((prev) => ({ ...prev, [studentId]: '' }));
      const refreshTasks = [loadStudents(search, statusFilter)];
      if (selectedDetail?.student?.user_id === studentId) {
        refreshTasks.push(handleViewDetail(studentId));
      }
      await Promise.all(refreshTasks);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update student status.'));
    }
  };

  const handleSaveStudentProfile = async (event) => {
    event.preventDefault();
    if (!editProfile) return;
    setFeedback('');
    setError('');
    if (!editProfile.full_name || editProfile.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!editProfile.department || editProfile.department.trim().length < 2) {
      setError('Department is required.');
      return;
    }
    if (!editProfile.academic_year || editProfile.academic_year.trim().length < 2) {
      setError('Academic year is required.');
      return;
    }
    if (!editProfile.mobile || !/^[0-9+\-\s()]{7,20}$/.test(editProfile.mobile.trim())) {
      setError('Valid mobile number (7-20 digits) is required.');
      return;
    }
    try {
      const res = await api.put(`/admin/students/${editProfile.user_id}`, {
        full_name: editProfile.full_name.trim(),
        department: editProfile.department.trim(),
        academic_year: editProfile.academic_year.trim(),
        mobile: editProfile.mobile.trim(),
      });
      setFeedback(res.data.message);
      await Promise.all([loadStudents(search, statusFilter), handleViewDetail(editProfile.user_id)]);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update student profile.'));
    }
  };

  const renderConfirmButton = (studentId, nextStatus, label, className) => {
    const isConfirming =
      confirmAction?.studentId === studentId && confirmAction?.nextStatus === nextStatus;
    if (isConfirming) {
      return (
        <>
          <button
            type="button"
            onClick={() => handleStatusChange(studentId, nextStatus)}
            className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded"
          >
            Confirm {label}
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction(null)}
            className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-200 rounded"
          >
            Cancel
          </button>
        </>
      );
    }
    return (
      <button
        type="button"
        onClick={() => requestStatusChange(studentId, nextStatus)}
        className={className}
      >
        {label}
      </button>
    );
  };

  const renderStatusActions = (st) => {
    const status = st.account_status;
    return (
      <>
        {status === 'PENDING' && (
          <>
            <button
              type="button"
              onClick={() => requestStatusChange(st.user_id, 'ACTIVE')}
              className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
            >
              Approve
            </button>
            {renderConfirmButton(
              st.user_id,
              'REJECTED',
              'Reject',
              'px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded'
            )}
          </>
        )}
        {status === 'ACTIVE' && (
          <>
            {renderConfirmButton(
              st.user_id,
              'SUSPENDED',
              'Suspend',
              'px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded'
            )}
            {renderConfirmButton(
              st.user_id,
              'DEACTIVATED',
              'Deactivate',
              'px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded'
            )}
          </>
        )}
        {status === 'REJECTED' && (
          <>
            <button
              type="button"
              onClick={() => requestStatusChange(st.user_id, 'ACTIVE')}
              className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
            >
              Approve
            </button>
            {renderConfirmButton(
              st.user_id,
              'DEACTIVATED',
              'Deactivate',
              'px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded'
            )}
          </>
        )}
        {status === 'SUSPENDED' && (
          <>
            <button
              type="button"
              onClick={() => requestStatusChange(st.user_id, 'ACTIVE')}
              className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
            >
              Activate
            </button>
            {renderConfirmButton(
              st.user_id,
              'DEACTIVATED',
              'Deactivate',
              'px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded'
            )}
          </>
        )}
        {status === 'DEACTIVATED' && (
          <button
            type="button"
            onClick={() => requestStatusChange(st.user_id, 'ACTIVE')}
            className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
          >
            Activate
          </button>
        )}
      </>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadStudents(search, statusFilter);
          }}
          className="flex-1 flex gap-2"
        >
          <input
            type="text"
            aria-label="Search students by name, College ID, or enrollment number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, College ID, or enrollment number..."
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
          />
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg"
          >
            Search
          </button>
        </form>
        <select
          aria-label="Filter students by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Verification</option>
          <option value="ACTIVE">Active</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DEACTIVATED">Deactivated</option>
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
        <div className="py-10 text-center text-sm text-slate-500">Loading students...</div>
      ) : students.length === 0 ? (
        <EmptyState title="No students found" description="Registered student accounts will appear here for verification." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-4 font-medium">College ID / Enrollment</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Activity</th>
                <th className="py-3 px-4 font-medium">Verification &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {students.map((st) => (
                <tr key={st.user_id} className="align-top">
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-slate-900">{st.full_name}</p>
                    <p className="text-xs text-slate-500">{st.college_email}</p>
                    <p className="text-xs text-slate-500">{st.department} · {st.academic_year}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                    <div>{st.college_id}</div>
                    <div className="text-slate-500 mt-0.5">{st.enrollment_number}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`font-medium ${getStatusTextColor(st.account_status)}`}>
                      {formatStatusLabel(st.account_status)}
                    </span>
                    {st.status_reason && (
                      <p className="text-xs text-slate-500 mt-1 max-w-[180px]">{st.status_reason}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                    <div>{st.report_count} reports</div>
                    <div>{st.claim_count} claims</div>
                  </td>
                  <td className="py-3.5 px-4 space-y-2">
                    <input
                      type="text"
                      aria-label={`Reason for ${st.full_name}`}
                      value={reasonById[st.user_id] || ''}
                      onChange={(e) =>
                        setReasonById((prev) => ({ ...prev, [st.user_id]: e.target.value }))
                      }
                      placeholder="Reason (required to reject, suspend, deactivate)"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {renderStatusActions(st)}
                      <button
                        type="button"
                        onClick={() => handleViewDetail(st.user_id)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-800 border border-slate-300 rounded"
                      >
                        Inspect / Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedDetail && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Student Inspection: {selectedDetail.student.full_name}
                </h2>
                <span className={`text-xs font-semibold ${getStatusTextColor(selectedDetail.student.account_status)}`}>
                  {formatStatusLabel(selectedDetail.student.account_status)}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-500">
                {selectedDetail.student.college_id} · {selectedDetail.student.enrollment_number}
              </p>
              <p className="text-xs text-slate-500">
                {selectedDetail.student.college_email} · Registered {formatDateTime(selectedDetail.student.created_at)}
              </p>
              {selectedDetail.student.status_reason && (
                <p className="text-xs text-slate-700 pt-1">
                  <span className="font-medium">Status Reason:</span> {selectedDetail.student.status_reason}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 self-start"
            >
              Close
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <input
              type="text"
              aria-label={`Inspection reason for ${selectedDetail.student.full_name}`}
              value={reasonById[selectedDetail.student.user_id] || ''}
              onChange={(e) =>
                setReasonById((prev) => ({
                  ...prev,
                  [selectedDetail.student.user_id]: e.target.value,
                }))
              }
              placeholder="Reason (required to reject, suspend, or deactivate)"
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            />
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {renderStatusActions(selectedDetail.student)}
            </div>
          </div>

          {editProfile && (
            <form onSubmit={handleSaveStudentProfile} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label htmlFor="edit-student-name" className="block text-xs text-slate-600 mb-1">Full Name</label>
                <input
                  id="edit-student-name"
                  type="text"
                  value={editProfile.full_name}
                  onChange={(e) => setEditProfile((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="edit-student-dept" className="block text-xs text-slate-600 mb-1">Department</label>
                <input
                  id="edit-student-dept"
                  type="text"
                  value={editProfile.department}
                  onChange={(e) => setEditProfile((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="edit-student-year" className="block text-xs text-slate-600 mb-1">Academic Year</label>
                <input
                  id="edit-student-year"
                  type="text"
                  value={editProfile.academic_year}
                  onChange={(e) => setEditProfile((p) => ({ ...p, academic_year: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="edit-student-mobile" className="block text-xs text-slate-600 mb-1">Mobile</label>
                <input
                  id="edit-student-mobile"
                  type="text"
                  value={editProfile.mobile}
                  onChange={(e) => setEditProfile((p) => ({ ...p, mobile: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Save Profile
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-semibold text-slate-900 mb-2">Reports ({selectedDetail.reports.length})</h3>
              {selectedDetail.reports.length === 0 ? (
                <p className="text-xs text-slate-500">No item reports submitted.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedDetail.reports.map((r) => (
                    <li key={r.item_id} className="p-3 flex justify-between gap-2 text-xs">
                      <Link to={`/items/${r.item_id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">
                        {r.item_name} ({r.report_type})
                      </Link>
                      <span className="font-mono text-slate-500">{r.moderation_status} · {r.item_status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-2">Claims ({selectedDetail.claims.length})</h3>
              {selectedDetail.claims.length === 0 ? (
                <p className="text-xs text-slate-500">No ownership claims submitted.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedDetail.claims.map((c) => (
                    <li key={c.claim_id} className="p-3 flex justify-between gap-2 text-xs">
                      <Link to={`/items/${c.item_id}`} className="font-medium text-slate-900 hover:text-teal-700 hover:underline">
                        {c.item_name}
                      </Link>
                      <span className="font-mono text-slate-500">{c.claim_status} · {formatDate(c.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">
              Account Status &amp; Registration History ({(selectedDetail.history || []).length})
            </h3>
            {!selectedDetail.history || selectedDetail.history.length === 0 ? (
              <p className="text-xs text-slate-500">No status history logged yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {selectedDetail.history.map((entry) => {
                  const prevStatus = entry.old_data?.account_status;
                  const nextStatus = entry.new_data?.account_status;
                  const reason = entry.new_data?.status_reason;
                  return (
                    <li key={entry.audit_id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-medium text-slate-900">{entry.action}</span>
                          {nextStatus && (
                            <span className="text-slate-600">
                              {prevStatus ? `${prevStatus} → ${nextStatus}` : nextStatus}
                            </span>
                          )}
                        </div>
                        {reason && <p className="text-slate-600">Reason: {reason}</p>}
                        <p className="text-slate-500">
                          By: {entry.actor_name ? `${entry.actor_name} (${entry.actor_college_id})` : 'Student Registration / System'}
                        </p>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
