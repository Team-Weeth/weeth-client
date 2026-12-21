/**
 * OAuth route가 기존 회원 로그인 성공 시 심는 1회성 쿠키 키.
 * 값은 로그인 수단(kakao | apple)이며, LoginAnalytics가 읽어 `login` 이벤트를 보낸 뒤 즉시 삭제한다.
 */
export const LOGIN_METHOD_COOKIE_KEY = 'login_method';

/** 로그인 직후 리다이렉트 도착 페이지에서 읽히면 충분하므로 짧게 유지한다. */
export const LOGIN_METHOD_COOKIE_MAX_AGE = 60 * 5;
