import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDateTime } from '../../utils/formatters.js';
import AdminAuditLogsTab from './AdminAuditLogsTab.jsx';
import AdminCategoriesTab from './AdminCategoriesTab.jsx';
import AdminClaimsTab from './AdminClaimsTab.jsx';
import AdminOverviewTab from './AdminOverviewTab.jsx';
import AdminReportsTab from './AdminReportsTab.jsx';
import AdminStudentsTab from './AdminStudentsTab.jsx';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'students', label: 'Manage Students' },
  { id: 'reports', label: 'Manage Reports' },
  { id: 'claims', label: 'Manage Claims' },
  { id: 'categories', label: 'Manage Categories' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'audit-logs', label: 'Audit Logs' },
];

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const {
    profile,
    notifications,
    unreadCount,
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-teal-700">
            Administrator Workspace
          </p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Campus Administration
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify student accounts, moderate lost and found reports, review ownership claims, manage categories, and audit platform activity.
          </p>
        </div>
        {profile && (
          <div className="text-xs text-slate-600 sm:text-right shrink-0">
            <p className="font-medium text-slate-900">{profile.full_name}</p>
            <p className="font-mono text-slate-500">{profile.college_id}</p>
          </div>
        )}
      </div>

      <nav
        aria-label="Admin sections"
        className="mt-5 flex items-center gap-1 overflow-x-auto pb-2 border-b border-slate-200"
      >
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tab.id === 'notifications' && unreadCount > 0
              ? `${tab.label} (${unreadCount})`
              : tab.label}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {activeTab === 'overview' && <AdminOverviewTab onNavigateTab={setActiveTab} />}
        {activeTab === 'students' && <AdminStudentsTab />}
        {activeTab === 'reports' && <AdminReportsTab />}
        {activeTab === 'claims' && <AdminClaimsTab />}
        {activeTab === 'categories' && <AdminCategoriesTab />}
        {activeTab === 'notifications' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Admin Notifications ({unreadCount} unread)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  Refresh
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                  >
                    Mark All Read
                  </button>
                )}
              </div>
            </div>

            {notifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No administrator notifications yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((notif) => (
                  <li
                    key={notif.notification_id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      notif.is_read ? 'bg-white' : 'bg-teal-50/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{notif.title}</p>
                        {!notif.is_read && (
                          <span className="text-[11px] font-semibold text-teal-700">Unread</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{notif.message}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1">
                        {formatDateTime(notif.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {notif.related_item_id && (
                        <Link
                          to={`/items/${notif.related_item_id}`}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          Inspect Item
                        </Link>
                      )}
                      {!notif.is_read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(notif.notification_id)}
                          className="px-3 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 rounded-lg hover:bg-teal-50"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {activeTab === 'audit-logs' && <AdminAuditLogsTab />}
      </div>
    </div>
  );
}
