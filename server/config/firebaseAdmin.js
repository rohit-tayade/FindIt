import dotenv from 'dotenv';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config();

let adminAuthInstance = null;
let configError = null;

function resolveServiceAccount() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson && rawJson.trim().startsWith('{')) {
    const parsed = JSON.parse(rawJson);
    if (parsed.project_id && parsed.client_email && parsed.private_key) {
      return {
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
      };
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

function initFirebaseAdmin() {
  try {
    const serviceAccount = resolveServiceAccount();
    if (!serviceAccount) {
      configError =
        'Firebase Admin SDK credentials are not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_JSON) in server/.env.';
      return;
    }

    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount),
      });
    }
    adminAuthInstance = getAuth();
  } catch (err) {
    configError = `Failed to initialize Firebase Admin SDK: ${err.message}`;
  }
}

initFirebaseAdmin();

export function getFirebaseAdminAuth() {
  if (!adminAuthInstance) {
    const err = new Error(configError || 'Firebase Admin SDK is unavailable.');
    err.statusCode = 503;
    throw err;
  }
  return adminAuthInstance;
}
