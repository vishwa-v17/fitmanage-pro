import axios from 'axios';

const PRODUCTION_API_URL = 'https://fitmanage-backend-q82p.onrender.com/api';

const getBaseUrl = (): string => {
  let url = (import.meta.env.VITE_API_URL || '').trim();
  if (!url) {
    // If running in production browser (not localhost), point directly to deployed Render backend
    if (
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      return PRODUCTION_API_URL;
    }
    return '/api';
  }
  if (url.startsWith('http')) {
    url = url.replace(/\/+$/, ''); // Strip trailing slash
    if (!url.endsWith('/api')) {
      url = `${url}/api`; // Ensure /api suffix
    }
  }
  return url;
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 25000, // 25s timeout to support Render cold-starts while avoiding infinite hangs
  withCredentials: true, // Send and receive HttpOnly cookies
});

// Request interceptor to attach bearer token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fitmanage_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle session expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthorized and not already on the login or register page, clear and redirect
      if (
        !window.location.pathname.includes('/login') &&
        !window.location.pathname.includes('/register-initial')
      ) {
        localStorage.removeItem('fitmanage_token');
        localStorage.removeItem('fitmanage_admin');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

