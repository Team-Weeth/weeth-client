import * as Sentry from '@sentry/nextjs';
import axios from 'axios';
import { redirectToSessionExpiredLogin } from '@/lib/auth/sessionExpired';
import { getAppOriginServerFallback } from '@/utils/shared/url';

function getProxyBaseUrl(path: string) {
  if (typeof window !== 'undefined') {
    return path;
  }

  return `${getAppOriginServerFallback()}${path}`;
}

export const apiClient = axios.create({
  baseURL: getProxyBaseUrl('/api/proxy'),
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

export const apiClientV1 = axios.create({
  baseURL: getProxyBaseUrl('/api/proxy-v1'),
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// 동시 요청 시 refresh 중복 호출 방지용
let refreshPromise: Promise<void> | null = null;

/** 토큰 갱신. 이미 진행 중인 갱신이 있으면 그 결과를 공유 */
export function refreshAuthTokens(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post('/auth/refresh')
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** 갱신 거절(401) 여부. 네트워크 오류·타임아웃·5xx는 세션 만료에서 제외 */
export function isRefreshRejected(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

// Response: 401 시 refresh → 재시도
const createAuthInterceptor = (client: typeof apiClient) => {
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;

      // 갱신 요청의 401은 호출자에게 전달해야 한다. 재갱신하면 자신의 Promise를 기다리게 된다.
      if (
        error.response?.status === 401 &&
        originalRequest &&
        originalRequest.url !== '/auth/refresh' &&
        !originalRequest._retry
      ) {
        originalRequest._retry = true;

        try {
          await refreshAuthTokens();
        } catch (refreshError) {
          if (typeof window !== 'undefined' && isRefreshRejected(refreshError)) {
            redirectToSessionExpiredLogin();
          }
          return Promise.reject(error);
        }

        return client(originalRequest);
      }

      if (error.response?.status >= 500) {
        Sentry.captureException(error, {
          extra: {
            status: error.response.status,
            url: originalRequest?.url,
            method: originalRequest?.method,
          },
        });
      }

      return Promise.reject(error);
    },
  );
};

createAuthInterceptor(apiClient);
createAuthInterceptor(apiClientV1);
