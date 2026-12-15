import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL;
const isLocalhostUrl = (url) =>
  !url || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url);

export const API_BASE_URL =
  import.meta.env.DEV && isLocalhostUrl(configuredApiUrl)
    ? '/api'
    : configuredApiUrl || 'http://localhost:5001/api';

const CSRF_COOKIE_NAME = 'quizify_csrf';
const MUTATING_METHODS = ['post', 'put', 'patch', 'delete'];

let cachedCsrfToken = null;
let csrfPromise = null;

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function ensureCsrfToken() {
  const cookieToken = readCookie(CSRF_COOKIE_NAME);
  if (cookieToken) {
    cachedCsrfToken = cookieToken;
    return cookieToken;
  }

  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }

  if (!csrfPromise) {
    csrfPromise = api
      .get('/auth/csrf-token')
      .then((res) => {
        cachedCsrfToken = res.data?.csrfToken || readCookie(CSRF_COOKIE_NAME);
        return cachedCsrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
}

export function clearCachedCsrfToken() {
  cachedCsrfToken = null;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  const isCsrfEndpoint = config.url?.includes('/auth/csrf-token');

  if (MUTATING_METHODS.includes(method) && !isCsrfEndpoint) {
    const token = readCookie(CSRF_COOKIE_NAME) || (await ensureCsrfToken().catch(() => null));
    if (token) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = token;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.data?.csrfToken) {
      cachedCsrfToken = response.data.csrfToken;
    }
    return response;
  },
  (error) => Promise.reject(error)
);

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const serverMessage = error?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (error?.message === 'Network Error') {
    return 'Unable to reach the server. Please check your connection.';
  }
  return error?.message || fallback;
}

export default api;
