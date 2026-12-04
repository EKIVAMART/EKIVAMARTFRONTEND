/* eslint-disable @typescript-eslint/no-explicit-any */
import axios from 'axios';
import { API_BASE_URL } from '@/lib/api-base-url';
import { logout, setTokens } from '@/lib/features/auth/authSlice';

declare module 'axios' {
  interface AxiosRequestConfig {
    requireAuth?: boolean;
  }
}

let storeInstance: any = null;

export const injectStore = (s: any) => {
  storeInstance = s;
};

export { API_BASE_URL } from '@/lib/api-base-url';

// Create axios instance
export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

const getToken = (key: 'accessToken' | 'refreshToken'): string | null =>
  (typeof window !== 'undefined' ? localStorage.getItem(key) : null) ||
  storeInstance?.getState()?.auth?.[key] ||
  null;

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  sessionId?: string;
}

let pendingRefresh: Promise<SessionTokens> | undefined;

export async function refreshSession(): Promise<SessionTokens> {
  if (pendingRefresh) return pendingRefresh;

  const refreshToken = getToken('refreshToken');
  if (!refreshToken) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  pendingRefresh = axios
    .post<{ data: SessionTokens }>(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      { timeout: axiosInstance.defaults.timeout }
    )
    .then(({ data }) => {
      if (!data?.data?.accessToken || !data.data.refreshToken) {
        throw new Error('The server did not return refreshed session tokens.');
      }
      if (getToken('refreshToken') !== refreshToken) {
        throw new Error('The session changed while refreshing.');
      }
      storeInstance?.dispatch(setTokens(data.data));
      return data.data;
    })
    .catch((error: unknown) => {
      if (getToken('refreshToken') === refreshToken) {
        storeInstance?.dispatch(logout());
      }
      throw error;
    })
    .finally(() => {
      pendingRefresh = undefined;
    });

  return pendingRefresh;
}

axiosInstance.interceptors.request.use(async (config: any) => {
  if (config.skipAuth || config.headers?.skipAuth || config.headers?.noAuth) {
    if (config.headers?.skipAuth) delete config.headers.skipAuth;
    if (config.headers?.noAuth) delete config.headers.noAuth;
    return config;
  }

  let token = getToken('accessToken');
  if (!token && config.requireAuth) {
    const { accessToken, sessionId } = await refreshSession();
    token = accessToken;
    config._retry = true;
    if (config.url === '/auth/logout') {
      if (!sessionId) throw new Error('Could not determine the current session ID for logout.');
      config.data = { sessionId };
    }
  }

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // For FormData requests, remove Content-Type so browser sets it with boundary
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }

  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: any) => {
    const request = error.config;
    if (
      error.response?.status !== 401 ||
      !request ||
      request._retry ||
      ['/auth/login', '/auth/register', '/auth/refresh'].includes(request.url)
    ) {
      throw error;
    }

    request._retry = true;
    if (!getToken('refreshToken')) {
      storeInstance?.dispatch(logout());
      throw error;
    }

    const { accessToken, sessionId } = await refreshSession();
    request.headers.Authorization = `Bearer ${accessToken}`;

    if (request.url === '/auth/logout') {
      if (!sessionId) throw error;
      request.data = { sessionId };
    }

    return axiosInstance(request);
  }
);

export default axiosInstance;
