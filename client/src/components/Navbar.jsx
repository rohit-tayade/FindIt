import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Menu, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../utils/formatters.js';

export default function Navbar() {
  const {
    firebaseUser,
    profile,
    logout,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/auth');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
      isActive
        ? 'text-teal-700 border-teal-700'
        : 'text-slate-600 border-transparent hover:text-slate-900'
    }`;

  const isSignedIn = Boolean(firebaseUser && profile);
  const isAdmin = isSignedIn && profile?.role === 'ADMIN';
  const isStudent = isSignedIn && profile?.role === 'STUDENT';
  const brandDestination = isAdmin ? '/admin/dashboard' : isStudent ? '/student/dashboard' : '/';

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        <Link
          to={brandDestination}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FindIt
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {!isSignedIn && (
            <>
              <NavLink to="/" end className={navLinkClass}>
                Explore
              </NavLink>
              <NavLink to="/auth" className={navLinkClass}>
                Portals
              </NavLink>
            </>
          )}

          {isStudent && (
            <>
              <NavLink to="/student/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/" end className={navLinkClass}>
                Explore
              </NavLink>
              <NavLink to="/report" className={navLinkClass}>
                Report Item
              </NavLink>
              <NavLink to="/activity" className={navLinkClass}>
                My Activity
              </NavLink>
            </>
          )}

          {isAdmin && (
            <>
              <NavLink to="/admin/dashboard" className={navLinkClass}>
                Admin Dashboard
              </NavLink>
              <NavLink to="/" end className={navLinkClass}>
                Explore Feed
              </NavLink>
              <NavLink to="/notifications" className={navLinkClass}>
                Notifications
              </NavLink>
            </>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isSignedIn ? (
            <>
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
                >
                  <Bell className="w-5 h-5" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[11px] font-mono font-medium flex items-center justify-center tabular-nums">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">Notifications</span>
                        <div className="flex items-center gap-3">
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                            >
                              Mark all read
                            </button>
                          )}
                          <Link
                            to="/notifications"
                            onClick={() => setNotifOpen(false)}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                          >
                            View all
                          </Link>
                        </div>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-sm text-slate-500">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((item) => (
                            <button
                              key={item.notification_id}
                              type="button"
                              onClick={() => {
                                if (!item.is_read) {
                                  markNotificationRead(item.notification_id);
                                }
                                if (item.related_item_id) {
                                  setNotifOpen(false);
                                  navigate(`/items/${item.related_item_id}`);
                                }
                              }}
                              className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                                item.is_read ? 'bg-white' : 'bg-teal-50/40'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium text-slate-900">{item.title}</p>
                                {!item.is_read && (
                                  <span className="text-[11px] font-medium text-teal-700 shrink-0">
                                    Unread
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.message}</p>
                              <p className="text-[11px] font-mono text-slate-400 mt-1.5">
                                {formatDateTime(item.created_at)}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  aria-label="Account menu"
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{profile.full_name}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50"
                    >
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-medium text-slate-900 truncate">{profile.college_email}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {isAdmin ? 'Administrator' : 'Student'} · {profile.account_status}
                        </p>
                      </div>
                      <Link
                        to={isAdmin ? '/admin/dashboard' : '/student/dashboard'}
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        {isAdmin ? 'Admin Dashboard' : 'Student Dashboard'}
                      </Link>
                      {isStudent && (
                        <>
                          <Link
                            to="/student/verification"
                            onClick={() => setProfileOpen(false)}
                            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            Verification Status
                          </Link>
                          <Link
                            to="/activity"
                            onClick={() => setProfileOpen(false)}
                            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            My Activity
                          </Link>
                        </>
                      )}
                      <Link
                        to="/notifications"
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        Notifications ({unreadCount})
                      </Link>
                      <Link
                        to="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        Profile
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-sm text-red-700 hover:bg-red-50"
                      >
                        Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/student/login"
                className="text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Student Login
              </Link>
              <Link
                to="/admin/login"
                className="text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Admin Login
              </Link>
              <Link
                to="/student/register"
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Register
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
            className="md:hidden border-t border-slate-200 bg-white overflow-hidden"
          >
            <div className="px-4 py-3 space-y-1">
              {isStudent && (
                <>
                  <Link
                    to="/student/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-teal-700"
                  >
                    Student Dashboard
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Explore
                  </Link>
                  <Link
                    to="/report"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Report Item
                  </Link>
                  <Link
                    to="/activity"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    My Activity
                  </Link>
                  <Link
                    to="/student/verification"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Verification Status
                  </Link>
                  <Link
                    to="/notifications"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Notifications ({unreadCount} unread)
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left py-2.5 text-sm font-medium text-red-700"
                  >
                    Sign Out
                  </button>
                </>
              )}

              {isAdmin && (
                <>
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-teal-700"
                  >
                    Admin Dashboard
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Explore Feed
                  </Link>
                  <Link
                    to="/notifications"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Notifications ({unreadCount} unread)
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left py-2.5 text-sm font-medium text-red-700"
                  >
                    Sign Out
                  </button>
                </>
              )}

              {!isSignedIn && (
                <>
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Explore
                  </Link>
                  <Link
                    to="/auth"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 text-sm font-medium text-slate-800"
                  >
                    Authentication Portal
                  </Link>
                  <div className="pt-2 grid grid-cols-1 gap-2">
                    <Link
                      to="/student/login"
                      onClick={() => setMobileOpen(false)}
                      className="text-center py-2.5 text-sm font-medium border border-slate-300 rounded-lg text-slate-800"
                    >
                      Student Login
                    </Link>
                    <Link
                      to="/student/register"
                      onClick={() => setMobileOpen(false)}
                      className="text-center py-2.5 text-sm font-medium bg-teal-700 text-white rounded-lg"
                    >
                      Student Registration
                    </Link>
                    <Link
                      to="/admin/login"
                      onClick={() => setMobileOpen(false)}
                      className="text-center py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg"
                    >
                      Admin Login
                    </Link>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
