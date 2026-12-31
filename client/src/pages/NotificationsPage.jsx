import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../utils/formatters.js';

export default function NotificationsPage() {
  const {
    profile,
    notifications,
    unreadCount,
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();
  const [filter, setFilter] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const visibleNotifications =
    filter === 'UNREAD' ? notifications.filter((item) => !item.is_read) : notifications;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchNotifications();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Persistent alerts for account verification, report moderation, ownership claims, and recovery updates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60"
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'ALL', label: `All (${notifications.length})` },
            { id: 'UNREAD', label: `Unread (${unreadCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          to={profile?.role === 'ADMIN' ? '/admin/dashboard' : '/student/dashboard'}
          className="text-xs font-medium text-teal-700 hover:underline"
        >
          Back to {profile?.role === 'ADMIN' ? 'Admin Dashboard' : 'Student Dashboard'}
        </Link>
      </div>

      {visibleNotifications.length === 0 ? (
        <EmptyState
          title={filter === 'UNREAD' ? 'No unread notifications' : 'No notifications yet'}
          description={
            filter === 'UNREAD'
              ? 'You are caught up on all unread updates.'
              : 'Updates about account approvals, report reviews, and claims will appear here.'
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {visibleNotifications.map((item) => (
            <div
              key={item.notification_id}
              className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                item.is_read ? 'bg-white' : 'bg-teal-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Bell
                    className={`w-4 h-4 shrink-0 ${item.is_read ? 'text-slate-400' : 'text-teal-700'}`}
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
                  {!item.is_read && (
                    <span className="text-[11px] font-semibold text-teal-700">Unread</span>
                  )}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{item.message}</p>
                <p className="text-xs font-mono text-slate-400">{formatDateTime(item.created_at)}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.related_item_id && (
                  <Link
                    to={`/items/${item.related_item_id}`}
                    onClick={() => {
                      if (!item.is_read) markNotificationRead(item.notification_id);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-lg"
                  >
                    View Item
                  </Link>
                )}
                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(item.notification_id)}
                    className="px-3 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
