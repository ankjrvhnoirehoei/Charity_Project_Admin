import axios from 'axios';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from '../App';

const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:3000';
const instance = axios.create({
  baseURL: apiBase,
  timeout: 15000,
});

// Request interceptor: attach access token if present
instance.interceptors.request.use((cfg) => {
  const token = getAccessToken();
  if (token) cfg.headers['Authorization'] = `Bearer ${token}`;
  return cfg;
});

// Response interceptor: on 401 attempt refresh using refresh token, then retry once.
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  })
  failedQueue = [];
};

instance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    // If status is 401 and we haven't already retried this request
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // queue the request until refresh completes
        return new Promise(function (resolve, reject) {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers['Authorization'] = 'Bearer ' + token;
          return axios(originalRequest);
        }).catch(err => Promise.reject(err));
      }

      isRefreshing = true;
      try {
        const resp = await axios.post(`${apiBase}/admin/auth/refresh`, { refreshToken }, { headers: { 'Authorization': `Bearer ${refreshToken}` } });
        const { accessToken: newAccess, refreshToken: newRefresh } = resp.data;
        // store
        setTokens({ accessToken: newAccess, refreshToken: newRefresh });
        instance.defaults.headers.common['Authorization'] = `Bearer ${newAccess}`;
        processQueue(null, newAccess);
        originalRequest.headers['Authorization'] = `Bearer ${newAccess}`;
        return instance(originalRequest);
      } catch (err) {
        processQueue(err, null);
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default instance;
