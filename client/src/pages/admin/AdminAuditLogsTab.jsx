import { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/EmptyState.jsx';
import api, { extractApiError } from '../../services/api.js';
import { formatDateTime } from '../../utils/formatters.js';

const PAGE_SIZE = 25;

export default function AdminAuditLogsTab() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [tableFilter, setTableFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async (targetOffset = offset) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/audit-logs', {
        params: {
          table_name: tableFilter,
          action: actionFilter,
          limit: PAGE_SIZE,
          offset: targetOffset,
        },
      });
      setLogs(res.data.logs || []);
      setTotal(res.data.total ?? (res.data.logs || []).length);
      setOffset(res.data.offset ?? targetOffset);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [tableFilter, actionFilter, offset]);

  useEffect(() => {
    loadLogs(0);
  }, [tableFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + logs.length, total);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadLogs(0);
          }}
          className="flex-1 flex gap-2"
        >
          <input
            type="text"
            aria-label="Filter audit logs by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action (e.g. MODERATE, ACCOUNT_STATUS, REVIEW_CLAIM)..."
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg">
            Filter
          </button>
        </form>

        <select
          aria-label="Filter audit logs by table"
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="ALL">All Tables</option>
          <option value="users">users</option>
          <option value="items">items</option>
          <option value="claims">claims</option>
          <option value="categories">categories</option>
        </select>
      </div>

      {error ? (
        <EmptyState
          tone="error"
          title="Audit Logs Unavailable"
          description={error}
          actionLabel="Retry"
          onAction={() => loadLogs(offset)}
        />
      ) : loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading audit logs...</div>
      ) : logs.length === 0 ? (
        <EmptyState title="No audit logs recorded yet" description="Administrative and workflow state changes are logged automatically." />
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Table / Record</th>
                  <th className="py-3 px-4 font-medium">Performed By &amp; Affected User</th>
                  <th className="py-3 px-4 font-medium">Old / New Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {logs.map((log) => (
                  <tr key={log.audit_id} className="align-top">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{log.action}</td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {log.table_name} #{log.record_id ?? '—'}
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-700 space-y-0.5">
                      <div>
                        {log.actor_name
                          ? `${log.actor_name} (${log.actor_college_id}${log.actor_role ? ` · ${log.actor_role}` : ''})`
                          : 'System / CLI'}
                      </div>
                      {log.target_name && (
                        <div className="text-[11px] text-slate-500">
                          Target: {log.target_name} ({log.target_college_id})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-md break-all space-y-1">
                      {log.old_data && (
                        <div>
                          <span className="font-sans font-semibold text-slate-500">Old: </span>
                          {JSON.stringify(log.old_data)}
                        </div>
                      )}
                      {log.new_data && (
                        <div>
                          <span className="font-sans font-semibold text-slate-700">New: </span>
                          {JSON.stringify(log.new_data)}
                        </div>
                      )}
                      {!log.old_data && !log.new_data && <span>—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <span className="font-mono">
              Showing {rangeStart}–{rangeEnd} of {total} audit entries
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={offset <= 0}
                onClick={() => loadLogs(Math.max(0, offset - PAGE_SIZE))}
                className="px-3 py-1.5 font-medium border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 rounded-lg"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => loadLogs(offset + PAGE_SIZE)}
                className="px-3 py-1.5 font-medium border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 rounded-lg"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
