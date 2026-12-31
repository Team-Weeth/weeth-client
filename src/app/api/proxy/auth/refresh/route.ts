import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_PATH } from '@/constants/api';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  ACCESS_COOKIE_OPTIONS,
  REFRESH_COOKIE_OPTIONS,
} from '@/lib/apis/cookies';
import {
  clearAuthCookies,
  isTokenRefreshRejected,
  requestTokenRefreshWithResponse,
} from '@/lib/apis/refresh';
import { isSafeRedirectPath } from '@/lib/auth/redirectPaths';
import { buildSessionExpiredLoginPath } from '@/lib/auth/sessionExpired';

function buildLoginResponse(appUrl: string, redirectPath: string) {
  return clearAuthCookies(
    NextResponse.redirect(new URL(buildSessionExpiredLoginPath(redirectPath), appUrl)),
  );
}

export async function POST() {
  try {
    if (!API_BASE_PATH) {
      return NextResponse.json({ error: 'API URL not configured' }, { status: 500 });
    }

    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_TOKEN_KEY)?.value;

    if (!refreshToken) {
      return clearAuthCookies(NextResponse.json({ error: 'No refresh token' }, { status: 401 }));
    }

    const refreshResult = await requestTokenRefreshWithResponse(refreshToken);

    // 백엔드 일시 장애로 로그아웃되지 않도록 401과 쿠키 삭제는 거절된 경우에만 적용
    if (!refreshResult?.tokens) {
      return isTokenRefreshRejected(refreshResult)
        ? clearAuthCookies(NextResponse.json({ error: 'Refresh failed' }, { status: 401 }))
        : NextResponse.json({ error: 'Refresh unavailable' }, { status: 502 });
    }

    cookieStore.set(ACCESS_TOKEN_KEY, refreshResult.tokens.accessToken, ACCESS_COOKIE_OPTIONS);
    cookieStore.set(REFRESH_TOKEN_KEY, refreshResult.tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[refresh-route][POST] unexpected error', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
  const redirectPath = request.nextUrl.searchParams.get('redirect');
  const safeRedirect = isSafeRedirectPath(redirectPath) ? redirectPath : '/hub';

  try {
    if (!API_BASE_PATH) {
      return buildLoginResponse(appUrl, safeRedirect);
    }

    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_TOKEN_KEY)?.value;

    if (!refreshToken) {
      return buildLoginResponse(appUrl, safeRedirect);
    }

    const refreshResult = await requestTokenRefreshWithResponse(refreshToken);

    if (!refreshResult) {
      return buildLoginResponse(appUrl, safeRedirect);
    }

    if (!refreshResult.tokens) {
      return buildLoginResponse(appUrl, safeRedirect);
    }

    const redirectResponse = NextResponse.redirect(new URL(safeRedirect, appUrl));
    redirectResponse.cookies.set(
      ACCESS_TOKEN_KEY,
      refreshResult.tokens.accessToken,
      ACCESS_COOKIE_OPTIONS,
    );
    redirectResponse.cookies.set(
      REFRESH_TOKEN_KEY,
      refreshResult.tokens.refreshToken,
      REFRESH_COOKIE_OPTIONS,
    );
    return redirectResponse;
  } catch (error) {
    console.error('[refresh-route][GET] unexpected error', error);
    return buildLoginResponse(appUrl, safeRedirect);
  }
}
