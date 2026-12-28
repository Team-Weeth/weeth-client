/** 만료 안내와 복귀 경로를 담은 로그인 화면 경로 */
function buildSessionExpiredLoginPath(redirectPath?: string): string {
  const params = new URLSearchParams({ expired: 'true' });
  if (redirectPath) params.set('redirect', redirectPath);
  return `/login?${params.toString()}`;
}

let isLeaving = false;

/** 로그인 만료로 화면을 떠나는 중인지 여부 */
function isLeavingForSessionExpired() {
  if (isLeaving) return true;
  // 서버 액션의 만료 redirect는 페이지를 새로 열지 않고 주소만 먼저 바뀐 채 이전 화면을 정리
  const { pathname, search } = window.location;
  return pathname === '/login' && new URLSearchParams(search).get('expired') === 'true';
}

/** 브라우저에서 현재 화면을 복귀 경로로 담아 로그인 화면으로 이동 */
function redirectToSessionExpiredLogin() {
  const { pathname, search } = window.location;
  // 로그인 화면에서 다시 이동하면 기존 redirect 값이 사라지므로 제외
  if (pathname === '/login') return;
  isLeaving = true;
  // 뒤로 가기로 이 화면이 캐시에서 되살아나면 보존·이탈 경고 재개
  window.addEventListener('pageshow', () => (isLeaving = false), { once: true });
  window.location.href = buildSessionExpiredLoginPath(`${pathname}${search}`);
}

export { isLeavingForSessionExpired, buildSessionExpiredLoginPath, redirectToSessionExpiredLogin };
