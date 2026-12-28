import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { API_BASE_PATH } from '@/constants/api';
import { buildSessionExpiredLoginPath } from '@/lib/auth/sessionExpired';
import {
  ACCESS_COOKIE_OPTIONS,
  ACCESS_TOKEN_KEY,
  REFRESH_COOKIE_OPTIONS,
  REFRESH_TOKEN_KEY,
} from './cookies';
import { isTokenRefreshRejected, requestTokenRefreshWithResponse } from './refresh';

interface RequestOptions extends Omit<RequestInit, 'method' | 'body'> {
  params?: Record<string, string | number>;
}

export class ApiError extends Error {
  status: number;
  code: number;

  constructor(status: number, code: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function isErrorResponse(value: unknown): value is {
  message?: string;
  code?: number;
} {
  return typeof value === 'object' && value !== null;
}

function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = `${API_BASE_PATH}${path}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      searchParams.set(key, String(value));
    });
    url += `?${searchParams.toString()}`;
  }
  return url;
}

async function getRequestPath(): Promise<string> {
  const headerStore = await headers();
  const pathname = headerStore.get('x-pathname') ?? '/hub';
  const search = headerStore.get('x-search') ?? '';
  return `${pathname}${search}`;
}

/** 서버 액션이 끝난 뒤의 렌더 단계는 쿠키를 쓸 수 없으므로, 토큰을 교체하기 전에 같은 값을 써서 확인 */
function canWriteCookies(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  refreshToken: string,
): boolean {
  try {
    cookieStore.set(REFRESH_TOKEN_KEY, refreshToken, REFRESH_COOKIE_OPTIONS);
    return true;
  } catch {
    return false;
  }
}

/**
 * 서버 액션 안에서 토큰 갱신. 서버 컴포넌트와 달리 쿠키를 쓸 수 있어 화면 이동 없이 처리
 * - 갱신 라우트로 redirect하면 성공해도 화면이 다시 마운트돼 작성 중이던 입력값 유실
 */
async function refreshInServerAction(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  refreshToken: string,
): Promise<void> {
  const result = await requestTokenRefreshWithResponse(refreshToken);

  if (result?.tokens) {
    cookieStore.set(ACCESS_TOKEN_KEY, result.tokens.accessToken, ACCESS_COOKIE_OPTIONS);
    cookieStore.set(REFRESH_TOKEN_KEY, result.tokens.refreshToken, REFRESH_COOKIE_OPTIONS);
    return;
  }

  if (isTokenRefreshRejected(result)) {
    cookieStore.delete(ACCESS_TOKEN_KEY);
    cookieStore.delete(REFRESH_TOKEN_KEY);
    redirect(buildSessionExpiredLoginPath(await getRequestPath()));
  }

  throw new ApiError(502, 0, 'Token refresh unavailable');
}

async function refreshTokens(cookieStore: Awaited<ReturnType<typeof cookies>>): Promise<void> {
  const redirectPath = await getRequestPath();
  const requestHeaders = await headers();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_KEY)?.value;

  if (!refreshToken) {
    // 처음부터 로그인하지 않은 방문자는 만료 안내 대상에서 제외
    const hadSession =
      cookieStore.has(ACCESS_TOKEN_KEY) || requestHeaders.get('x-session-expired') === 'true';
    redirect(
      hadSession
        ? buildSessionExpiredLoginPath(redirectPath)
        : `/login?redirect=${encodeURIComponent(redirectPath)}`,
    );
  }
  if (requestHeaders.has('next-action') && canWriteCookies(cookieStore, refreshToken)) {
    return refreshInServerAction(cookieStore, refreshToken);
  }
  redirect(`/api/proxy/auth/refresh?redirect=${encodeURIComponent(redirectPath)}`);
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
  _retried = false,
): Promise<T> {
  const cookieStore = await cookies();
  const accessToken =
    cookieStore.get(ACCESS_TOKEN_KEY)?.value ??
    (process.env.NODE_ENV === 'development' ? process.env.DEV_ACCESS_TOKEN : undefined);
  const refreshToken = cookieStore.get(REFRESH_TOKEN_KEY)?.value;

  // If only the refresh token remains, refresh first so the initial SSR request
  // doesn't incur an avoidable 401 -> retry round trip.
  if (!accessToken && refreshToken && !_retried) {
    await refreshTokens(cookieStore);
    return request<T>(method, path, body, options, true);
  }

  const { params, ...fetchOptions } = options;
  const url = buildUrl(path, params);

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    ...fetchOptions.headers,
  };

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    ...fetchOptions,
  });

  if (response.status === 401) {
    if (_retried) {
      redirect(buildSessionExpiredLoginPath(await getRequestPath()));
    }

    await refreshTokens(cookieStore);
    return request<T>(method, path, body, options, true);
  }

  if (!response.ok) {
    const errorBody = await response.text();
    const responsePreview = errorBody.length > 200 ? `${errorBody.slice(0, 200)}...` : errorBody;
    console.error('apiServer request failed:', {
      method,
      url,
      status: response.status,
      statusText: response.statusText,
      responseBodyPreview: responsePreview,
    });
    let serverMessage: string | undefined;
    let serverCode = 0;
    try {
      const parsed: unknown = JSON.parse(errorBody);
      if (isErrorResponse(parsed)) {
        serverMessage = typeof parsed.message === 'string' ? parsed.message : undefined;
        serverCode = typeof parsed.code === 'number' ? parsed.code : 0;
      }
    } catch {
      // not JSON
    }
    throw new ApiError(
      response.status,
      serverCode,
      serverMessage ?? `API Error: ${response.status} ${response.statusText}`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const apiServer = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>('DELETE', path, undefined, options),
};
