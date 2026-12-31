import axios from 'axios';
import { auth } from '../config/firebase.js';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(error, fallback = 'An unexpected error occurred.') {
  const data = error?.response?.data;
  if (data?.error) return data.error;
  if (error?.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
  if (error?.message === 'Network Error') {
    return 'Unable to reach the FindIt server. Ensure the Express backend is running.';
  }
  return fallback;
}

export default api;
