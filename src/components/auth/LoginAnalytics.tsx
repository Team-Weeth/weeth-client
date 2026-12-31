'use client';

import { useEffect } from 'react';

import { LOGIN_METHOD_COOKIE_KEY } from '@/constants/analytics';
import { isLoginMethod, trackLogin } from '@/lib/analytics/authEvents';

function readCookie(key: string) {
  const entry = document.cookie.split('; ').find((item) => item.startsWith(`${key}=`));
  return entry ? decodeURIComponent(entry.slice(key.length + 1)) : null;
}

/**
 * 로그인 성공은 OAuth route의 서버 redirect로 결정되어 클라이언트 콜백이 없다.
 * route가 심어둔 1회성 쿠키를 리다이렉트 도착 페이지(어느 경로든)에서 읽어 `login`을 보내고 바로 지운다.
 */
function LoginAnalytics() {
  useEffect(() => {
    const method = readCookie(LOGIN_METHOD_COOKIE_KEY);
    if (method === null) return;

    document.cookie = `${LOGIN_METHOD_COOKIE_KEY}=; path=/; max-age=0; samesite=lax`;
    if (isLoginMethod(method)) trackLogin({ method });
  }, []);

  return null;
}

export { LoginAnalytics };
