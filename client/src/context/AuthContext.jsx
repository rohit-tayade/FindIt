import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../config/firebase.js';
import api, { extractApiError } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const authFlowLockRef = useRef(false);
  const syncSeqRef = useRef(0);

  const fetchNotifications = useCallback(async () => {
    if (!auth?.currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Keep existing state if notification fetch fails transiently
    }
  }, []);

  const syncProfile = useCallback(async (fbUser) => {
    const seq = ++syncSeqRef.current;
    if (!fbUser) {
      setProfile(null);
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return { profile: null, needsProfile: false, error: null };
    }
    try {
      const res = await api.get('/auth/me');
      if (seq !== syncSeqRef.current) {
        return { profile: res.data.user, needsProfile: false, error: null };
      }
      setProfile(res.data.user);
      setAuthError('');
      await fetchNotifications();
      return { profile: res.data.user, needsProfile: false, error: null };
    } catch (error) {
      if (seq !== syncSeqRef.current) {
        return { profile: null, needsProfile: false, error: null };
      }
      const code = error?.response?.data?.code;
      if (code === 'PROFILE_NOT_FOUND') {
        setProfile(null);
        setAuthError('');
        return { profile: null, needsProfile: true, error: null };
      }
      const message = extractApiError(error, 'Unable to load account profile.');
      setAuthError(message);
      return { profile: null, needsProfile: false, error: message };
    } finally {
      if (seq === syncSeqRef.current) {
        setLoading(false);
      }
    }
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (authFlowLockRef.current) {
        return;
      }
      syncProfile(user);
    });
    return () => unsubscribe();
  }, [syncProfile]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !firebaseUser) return undefined;
    let lastCheckedAt = Date.now();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden' || !auth?.currentUser || authFlowLockRef.current) return;
      const now = Date.now();
      if (now - lastCheckedAt < 5000) return;
      lastCheckedAt = now;
      syncProfile(auth.currentUser);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [firebaseUser, syncProfile]);

  const login = async (email, password) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured in client/.env.');
    }
    authFlowLockRef.current = true;
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      setFirebaseUser(credential.user);
      const syncResult = await syncProfile(credential.user);
      return { user: credential.user, ...syncResult };
    } finally {
      authFlowLockRef.current = false;
    }
  };

  const loginAdmin = async (email, password) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured in client/.env.');
    }
    authFlowLockRef.current = true;
    syncSeqRef.current += 1;
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      try {
        const token = await credential.user.getIdToken();
        const res = await api.get('/auth/admin-session', {
          headers: { Authorization: `Bearer ${token}` },
        });
        syncSeqRef.current += 1;
        setFirebaseUser(credential.user);
        setProfile(res.data.user);
        setAuthError('');
        setLoading(false);
        await fetchNotifications();
        return { user: credential.user, profile: res.data.user };
      } catch (error) {
        syncSeqRef.current += 1;
        await signOut(auth);
        setFirebaseUser(null);
        setProfile(null);
        setNotifications([]);
        setUnreadCount(0);
        setAuthError('');
        setLoading(false);
        const serverMsg = error?.response?.data?.error;
        const code = error?.response?.data?.code;
        if (code === 'PROFILE_NOT_FOUND' || error?.response?.status === 403 || error?.response?.status === 404) {
          throw new Error(
            serverMsg || 'Administrator access required. This account does not have an active Admin role in PostgreSQL.'
          );
        }
        throw error;
      }
    } finally {
      authFlowLockRef.current = false;
    }
  };

  const resetPassword = async (email) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured in client/.env.');
    }
    await sendPasswordResetEmail(auth, email.trim());
  };

  const register = async (formValues) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured in client/.env.');
    }
    authFlowLockRef.current = true;
    syncSeqRef.current += 1;
    try {
      let credential;
      if (auth.currentUser && auth.currentUser.email?.toLowerCase() === formValues.college_email.trim().toLowerCase()) {
        credential = { user: auth.currentUser };
      } else {
        credential = await createUserWithEmailAndPassword(
          auth,
          formValues.college_email.trim(),
          formValues.password
        );
      }

      const token = await credential.user.getIdToken();
      const res = await api.post(
        '/auth/register',
        {
          full_name: formValues.full_name,
          college_id: formValues.college_id,
          enrollment_number: formValues.enrollment_number,
          department: formValues.department,
          academic_year: formValues.academic_year,
          college_email: credential.user.email || formValues.college_email,
          mobile: formValues.mobile,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      syncSeqRef.current += 1;
      setFirebaseUser(credential.user);
      setProfile(res.data.user);
      setAuthError('');
      setLoading(false);
      await fetchNotifications();
      return res.data;
    } finally {
      authFlowLockRef.current = false;
    }
  };

  const logout = async () => {
    syncSeqRef.current += 1;
    if (auth) {
      await signOut(auth);
    }
    setFirebaseUser(null);
    setProfile(null);
    setNotifications([]);
    setUnreadCount(0);
    setAuthError('');
    setLoading(false);
  };

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) {
      return { profile: null, needsProfile: false, error: 'Not signed in.' };
    }
    return syncProfile(auth.currentUser);
  }, [syncProfile]);

  const markNotificationRead = async (notificationId) => {
    const target = notifications.find((n) => n.notification_id === notificationId);
    await api.patch(`/notifications/${notificationId}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n.notification_id === notificationId ? { ...n, is_read: true } : n))
    );
    if (target && !target.is_read) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
  };

  const markAllNotificationsRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        isFirebaseConfigured,
        notifications,
        unreadCount,
        login,
        loginAdmin,
        resetPassword,
        register,
        logout,
        refreshProfile,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
