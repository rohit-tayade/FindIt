import { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/EmptyState.jsx';
import api, { extractApiError } from '../../services/api.js';
import { formatDateTime } from '../../utils/formatters.js';

export default function AdminOverviewTab({ onNavigateTab }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/overview');
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load overview statistics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Loading statistics...</div>;
  if (error) {
    return (
      <EmptyState
        tone="error"
        title="Overview Unavailable"
        description={error}
        actionLabel="Retry"
        onAction={loadOverview}
      />
    );
  }
  if (!data) return null;

  const { users, items, claims, categories = [], recent_activity: recentActivity = [] } = data;

  const headlineMetrics = [
    {
      label: 'Total Students',
      value: users.total_students,
      note: `${users.pending_students} pending · ${users.active_students} active`,
      tab: 'students',
    },
    {
      label: 'Total Reports',
      value: items.total_reports,
      note: `${items.pending_moderation} pending moderation · ${items.approved_reports} approved`,
      tab: 'reports',
    },
    {
      label: 'Recovered Items',
      value: items.recovered_items,
      note: `${items.open_items ?? 0} open · ${items.closed_items ?? 0} closed`,
      tab: 'reports',
    },
    {
      label: 'Ownership Claims',
      value: claims.total_claims,
      note: `${claims.pending_claims} pending review · ${claims.approved_claims} approved`,
      tab: 'claims',
    },
  ];

  const breakdownSections = [
    {
      title: 'Student Accounts',
      tab: 'students',
      actionLabel: 'Manage Students',
      rows: [
        { label: 'Total Registered', value: users.total_students },
        { label: 'Pending Verification', value: users.pending_students, tone: 'text-amber-700' },
        { label: 'Active', value: users.active_students, tone: 'text-emerald-700' },
        { label: 'Rejected', value: users.rejected_students ?? 0, tone: 'text-red-700' },
        { label: 'Suspended', value: users.suspended_students ?? 0, tone: 'text-red-700' },
        { label: 'Deactivated', value: users.deactivated_students ?? 0, tone: 'text-slate-600' },
      ],
    },
    {
      title: 'Reports & Item Resolution',
      tab: 'reports',
      actionLabel: 'Manage Reports',
      rows: [
        { label: 'Total Reports', value: items.total_reports },
        { label: 'Pending Moderation', value: items.pending_moderation, tone: 'text-amber-700' },
        { label: 'Approved Reports', value: items.approved_reports, tone: 'text-emerald-700' },
        { label: 'Rejected Reports', value: items.rejected_reports, tone: 'text-red-700' },
        { label: 'Open Items', value: items.open_items ?? 0 },
        { label: 'Claim Pending Items', value: items.claim_pending_items ?? 0, tone: 'text-amber-700' },
        { label: 'Recovered Items', value: items.recovered_items, tone: 'text-emerald-700' },
        { label: 'Closed Items', value: items.closed_items ?? 0, tone: 'text-slate-600' },
      ],
    },
    {
      title: 'Ownership Claims',
      tab: 'claims',
      actionLabel: 'Manage Claims',
      rows: [
        { label: 'Total Claims', value: claims.total_claims },
        { label: 'Pending Review', value: claims.pending_claims, tone: 'text-amber-700' },
        { label: 'Approved Claims', value: claims.approved_claims, tone: 'text-emerald-700' },
        { label: 'Rejected Claims', value: claims.rejected_claims, tone: 'text-red-700' },
        { label: 'Cancelled by Claimant', value: claims.cancelled_claims ?? 0, tone: 'text-slate-600' },
      ],
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          All counts and activity records are queried directly from PostgreSQL.
        </p>
        <button
          type="button"
          onClick={loadOverview}
          className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
        >
          Refresh Statistics
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {headlineMetrics.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => onNavigateTab?.(m.tab)}
            className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">{m.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">{m.value}</p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">{m.note}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {breakdownSections.map((section) => (
          <div key={section.title} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h2 className="font-display text-sm font-semibold text-slate-900">{section.title}</h2>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(section.tab)}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
                  >
                    {section.actionLabel}
                  </button>
                )}
              </div>
              <dl className="mt-3 space-y-2 text-xs tabular-nums">
                {section.rows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600">{row.label}</dt>
                    <dd className={`font-mono font-semibold ${row.tone || 'text-slate-900'}`}>
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Recent Activities &amp; Important Updates
          </h2>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('audit-logs')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
            >
              View Full Audit Logs
            </button>
          )}
        </div>
        {recentActivity.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No audit activity recorded yet. Student registrations, report moderations, and claim reviews appear here automatically.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentActivity.map((entry) => (
              <li
                key={entry.audit_id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-semibold text-slate-900">{entry.action}</span>
                    <span className="font-mono text-slate-500">
                      {entry.table_name} #{entry.record_id ?? '—'}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    Actor:{' '}
                    {entry.actor_name
                      ? `${entry.actor_name} (${entry.actor_college_id}${entry.actor_role ? ` · ${entry.actor_role}` : ''})`
                      : 'System / CLI'}
                    {entry.target_name && (
                      <>
                        {' · '}Affected User: {entry.target_name} ({entry.target_college_id})
                      </>
                    )}
                  </p>
                </div>
                <span className="font-mono text-slate-400 shrink-0">
                  {formatDateTime(entry.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Category Breakdown (PostgreSQL View)
          </h2>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('categories')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
            >
              Manage Categories
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Total Reports</th>
                <th className="py-3 px-4 font-medium text-right">Approved Lost</th>
                <th className="py-3 px-4 font-medium text-right">Approved Found</th>
                <th className="py-3 px-4 font-medium text-right">Recovered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 tabular-nums">
              {categories.map((cat) => (
                <tr key={cat.category_id}>
                  <td className="py-3 px-4 font-medium text-slate-900">{cat.category_name}</td>
                  <td className="py-3 px-4 text-right font-mono">{cat.total_reports}</td>
                  <td className="py-3 px-4 text-right font-mono">{cat.approved_lost_count}</td>
                  <td className="py-3 px-4 text-right font-mono">{cat.approved_found_count}</td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-700">{cat.recovered_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
