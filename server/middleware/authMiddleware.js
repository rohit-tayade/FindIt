import { getFirebaseAdminAuth } from '../config/firebaseAdmin.js';
import { findUserByFirebaseUid } from '../models/userModel.js';
import { checkActiveUserAccess, checkAdminAccess, checkStudentAccess } from '../utils/workflows.js';

export async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Authentication required. Empty token.' });
  }

  try {
    const adminAuth = getFirebaseAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.firebaseUser = {
      uid: decoded.uid,
      email: decoded.email || null,
    };
    return next();
  } catch (error) {
    const status = error.statusCode || 401;
    return res.status(status).json({
      error: status === 503 ? error.message : 'Invalid or expired authentication token.',
    });
  }
}

export async function optionalFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next();
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return next();

  try {
    const adminAuth = getFirebaseAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.firebaseUser = {
      uid: decoded.uid,
      email: decoded.email || null,
    };
    const user = await findUserByFirebaseUid(decoded.uid);
    if (user) {
      req.currentUser = user;
    }
  } catch {
    // Public routes continue anonymously if optional token is absent or invalid
  }
  return next();
}

export async function loadCurrentUser(req, res, next) {
  try {
    const user = await findUserByFirebaseUid(req.firebaseUser.uid);
    if (!user) {
      return res.status(404).json({
        error: 'Student profile not found. Complete registration to continue.',
        code: 'PROFILE_NOT_FOUND',
      });
    }
    req.currentUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireActiveUser(req, res, next) {
  const access = checkActiveUserAccess(req.currentUser);
  if (!access.allowed) {
    return res.status(access.statusCode).json({
      error: access.error,
      code: access.code,
    });
  }
  return next();
}

export function requireAdmin(req, res, next) {
  const access = checkAdminAccess(req.currentUser);
  if (!access.allowed) {
    return res.status(access.statusCode).json({ error: access.error });
  }
  return next();
}

export function requireStudent(req, res, next) {
  const access = checkStudentAccess(req.currentUser);
  if (!access.allowed) {
    return res.status(access.statusCode).json({
      error: access.error,
      code: access.code,
    });
  }
  return next();
}
