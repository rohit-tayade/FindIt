import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import EmptyState from './components/EmptyState.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import AuthLandingPage from './pages/AuthLandingPage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ItemDetailsPage from './pages/ItemDetailsPage.jsx';
import MyActivityPage from './pages/MyActivityPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReportItemPage from './pages/ReportItemPage.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';
import StudentLoginPage from './pages/StudentLoginPage.jsx';
import StudentVerificationPage from './pages/StudentVerificationPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';

function SessionSyncBanner() {
  const { firebaseUser, authError, refreshProfile, logout } = useAuth();
  if (!firebaseUser || !authError) return null;

  return (
    <div role="alert" className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
        <span>Signed in with Firebase, but could not sync your campus profile: {authError}</span>
        <div className="flex items-center gap-3 shrink-0">
          <button type="button" onClick={refreshProfile} className="font-medium underline">
            Retry
          </button>
          <button type="button" onClick={logout} className="font-medium underline">
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <Navbar />
          <SessionSyncBanner />
          <main className="flex-1">
            <Routes>
              {/* Public campus discovery */}
              <Route path="/" element={<ExplorePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/items/:id" element={<ItemDetailsPage />} />

              {/* Role-separated authentication portal */}
              <Route path="/auth" element={<AuthLandingPage />} />
              <Route path="/login" element={<Navigate to="/auth" replace />} />
              <Route path="/student/login" element={<StudentLoginPage />} />
              <Route path="/student/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/student/register" element={<RegisterPage />} />
              <Route path="/register" element={<Navigate to="/student/register" replace />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Student routes */}
              <Route
                path="/student/dashboard"
                element={
                  <ProtectedRoute requireStudent>
                    <StudentDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/verification"
                element={
                  <ProtectedRoute requireStudent>
                    <StudentVerificationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report"
                element={
                  <ProtectedRoute requireStudent requireActive>
                    <ReportItemPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/activity"
                element={
                  <ProtectedRoute requireStudent>
                    <MyActivityPage />
                  </ProtectedRoute>
                }
              />

              {/* Shared authenticated routes */}
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

              {/* Catch-all 404 */}
              <Route
                path="*"
                element={
                  <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
                    <EmptyState
                      title="Page Not Found"
                      description="The page you requested does not exist on FindIt."
                    />
                    <Link
                      to="/"
                      className="inline-block px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                    >
                      Back to Explore
                    </Link>
                  </div>
                }
              />
            </Routes>
          </main>
          <footer className="border-t border-slate-200 bg-white">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>FindIt — Campus Lost &amp; Found Platform</span>
              <span>Lost something? Find it here.</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
