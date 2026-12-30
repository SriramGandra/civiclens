import axios from 'axios';

// In production on Vercel, set VITE_API_URL to your Render backend URL
// (e.g., https://civiclens-api.onrender.com). Locally it falls back to Vite's /api proxy.
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const getMediaUrl = (pathOrUrl) => {
  if (!pathOrUrl) return '';
  if (/^(https?:|blob:|data:)/i.test(pathOrUrl)) return pathOrUrl;
  return `${API_ORIGIN}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
};

const api = axios.create({
  baseURL: API_ORIGIN ? `${API_ORIGIN}/api` : '/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('civiclens_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const msg = error.response?.data?.message || '';
    if (
      status === 401 &&
      !error.config?.url?.includes('/auth/login') &&
      !error.config?.url?.includes('/auth/register')
    ) {
      localStorage.removeItem('civiclens_token');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('civiclens:auth-expired', { detail: msg }));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
