import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthLandingPage() {
  const { firebaseUser, profile, loading, logout } = useAuth();

  if (!loading && firebaseUser && profile) {
    if (profile.role === 'ADMIN') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    if (profile.account_status === 'ACTIVE') {
      return <Navigate to="/student/dashboard" replace />;
    }
    return <Navigate to="/student/verification" replace />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          FindIt Access Portal
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Choose how you want to sign in
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
          Students and campus administrators use separate portals backed by Firebase Authentication and verified PostgreSQL role records.
        </p>
      </div>

      {!loading && firebaseUser && !profile && (
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-900">
          <span>
            Signed in as <strong>{firebaseUser.email}</strong>, but your campus student profile is incomplete.
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/student/register"
              className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Complete Registration
            </Link>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 text-xs font-medium text-amber-900 border border-amber-300 rounded-lg hover:bg-amber-100"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">Student Login</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Sign in with your college email to check verification status, report lost or found belongings, and submit ownership claims.
            </p>
          </div>
          <Link
            to="/student/login"
            className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
          >
            Student Login
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">Student Registration</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Register your College ID and Enrollment Number. New student accounts enter pending status for administrator verification.
            </p>
          </div>
          <Link
            to="/student/register"
            className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Register as Student
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">Admin Login</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Restricted portal for campus administrators to verify students, moderate reports, review claims, and audit activity.
            </p>
          </div>
          <Link
            to="/admin/login"
            className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Admin Login
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
