import { NextRequest, NextResponse } from 'next/server';

import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  ACCESS_COOKIE_OPTIONS,
  REFRESH_COOKIE_OPTIONS,
} from '@/lib/apis/cookies';
import { LOGIN_METHOD_COOKIE_KEY, LOGIN_METHOD_COOKIE_MAX_AGE } from '@/constants/analytics';

/**
 * 네이티브 앱에서 직접 받아온 토큰을 httpOnly 쿠키로 저장.
 * 클라이언트(WebView)에서 fetch로 호출하여 서버 측 쿠키를 세팅한다.
 */
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { accessToken, refreshToken, name, loginMethod } = body;

  if (!accessToken || !refreshToken) {
    return NextResponse.json({ error: 'Missing tokens' }, { status: 400 });
  }

  const response = NextResponse.json({ success: true });

  response.cookies.set(ACCESS_TOKEN_KEY, accessToken, ACCESS_COOKIE_OPTIONS);
  response.cookies.set(REFRESH_TOKEN_KEY, refreshToken, REFRESH_COOKIE_OPTIONS);

  if (name) {
    response.cookies.set('userName', name, {
      path: '/',
      maxAge: 60 * 5,
    });
  }

  if (loginMethod) {
    response.cookies.set(LOGIN_METHOD_COOKIE_KEY, loginMethod, {
      path: '/',
      maxAge: LOGIN_METHOD_COOKIE_MAX_AGE,
      sameSite: 'lax',
    });
  }

  return response;
}
