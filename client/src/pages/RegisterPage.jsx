import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { extractApiError } from '../services/api.js';
import { validateRegisterForm } from '../utils/formatters.js';

export default function RegisterPage() {
  const { firebaseUser, profile, loading, register, logout, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const isCompletingProfile = Boolean(firebaseUser && !profile);

  const [values, setValues] = useState({
    full_name: '',
    college_id: '',
    enrollment_number: '',
    department: '',
    academic_year: '',
    college_email: firebaseUser?.email || '',
    mobile: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (firebaseUser?.email) {
      setValues((prev) => ({ ...prev, college_email: firebaseUser.email }));
    }
  }, [firebaseUser]);

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    const errors = validateRegisterForm(values, { requirePassword: !isCompletingProfile });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      await register(values);
      navigate('/student/verification', { replace: true });
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use') {
        setSubmitError('An account with this email already exists in Firebase. Please sign in instead.');
      } else if (err?.code === 'auth/operation-not-allowed') {
        setSubmitError('Email/Password registration is not enabled in Firebase Authentication Console.');
      } else {
        setSubmitError(extractApiError(err, err.message || 'Registration failed.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!loading && firebaseUser && profile) {
    if (profile.role === 'ADMIN') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return (
      <Navigate
        to={profile.account_status === 'ACTIVE' ? '/student/dashboard' : '/student/verification'}
        replace
      />
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-10 sm:py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {isCompletingProfile ? 'Complete Student Profile' : 'Student Registration'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {isCompletingProfile
            ? 'Your Firebase account is signed in. Submit your campus details below to complete registration for administrator verification.'
            : 'Create your campus student account. An administrator will verify your College ID and Enrollment Number before activating reporting and claim access.'}
        </p>

        {isCompletingProfile && (
          <div className="mt-4 p-3 text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg flex items-center justify-between gap-3">
            <span>Signed in as {firebaseUser.email}</span>
            <button
              type="button"
              onClick={logout}
              className="font-medium underline whitespace-nowrap"
            >
              Use another account
            </button>
          </div>
        )}

        {!isFirebaseConfigured && (
          <div className="mt-4 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
            Firebase Authentication is not configured yet. Configure <span className="font-mono">VITE_FIREBASE_*</span> variables in <span className="font-mono">client/.env</span> before submitting registration.
          </div>
        )}

        {submitError && (
          <div role="alert" className="mt-4 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-full-name" className="block text-sm font-medium text-slate-800 mb-1">
              Full Name
            </label>
            <input
              id="reg-full-name"
              type="text"
              value={values.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            {fieldErrors.full_name && <p className="mt-1 text-xs text-red-700">{fieldErrors.full_name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-college-id" className="block text-sm font-medium text-slate-800 mb-1">
                College ID
              </label>
              <input
                id="reg-college-id"
                type="text"
                value={values.college_id}
                onChange={(e) => handleChange('college_id', e.target.value)}
                placeholder="e.g. BT23CS045"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.college_id && <p className="mt-1 text-xs text-red-700">{fieldErrors.college_id}</p>}
            </div>

            <div>
              <label htmlFor="reg-enrollment" className="block text-sm font-medium text-slate-800 mb-1">
                Enrollment Number
              </label>
              <input
                id="reg-enrollment"
                type="text"
                value={values.enrollment_number}
                onChange={(e) => handleChange('enrollment_number', e.target.value)}
                placeholder="e.g. 20231045012"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.enrollment_number && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.enrollment_number}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-department" className="block text-sm font-medium text-slate-800 mb-1">
                Department
              </label>
              <input
                id="reg-department"
                type="text"
                value={values.department}
                onChange={(e) => handleChange('department', e.target.value)}
                placeholder="e.g. Computer Science"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.department && <p className="mt-1 text-xs text-red-700">{fieldErrors.department}</p>}
            </div>

            <div>
              <label htmlFor="reg-year" className="block text-sm font-medium text-slate-800 mb-1">
                Academic Year / Semester
              </label>
              <input
                id="reg-year"
                type="text"
                value={values.academic_year}
                onChange={(e) => handleChange('academic_year', e.target.value)}
                placeholder="e.g. 3rd Year / Sem 5"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.academic_year && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.academic_year}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800 mb-1">
                College Email
              </label>
              <input
                id="reg-email"
                type="email"
                value={values.college_email}
                disabled={isCompletingProfile}
                onChange={(e) => handleChange('college_email', e.target.value)}
                placeholder="name@college.edu"
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:border-teal-700 ${
                  isCompletingProfile ? 'bg-slate-100 text-slate-600 border-slate-200' : 'border-slate-300'
                }`}
              />
              {fieldErrors.college_email && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.college_email}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-mobile" className="block text-sm font-medium text-slate-800 mb-1">
                Mobile Number
              </label>
              <input
                id="reg-mobile"
                type="tel"
                value={values.mobile}
                onChange={(e) => handleChange('mobile', e.target.value)}
                placeholder="10-digit number"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.mobile && <p className="mt-1 text-xs text-red-700">{fieldErrors.mobile}</p>}
            </div>
          </div>

          {!isCompletingProfile && (
            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800 mb-1">
                Password (Firebase Auth)
              </label>
              <input
                id="reg-password"
                type="password"
                value={values.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
              {fieldErrors.password && <p className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting
              ? 'Saving...'
              : isCompletingProfile
              ? 'Complete Student Registration'
              : 'Register Student Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/student/login" className="font-medium text-teal-700 hover:underline">
            Student Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
