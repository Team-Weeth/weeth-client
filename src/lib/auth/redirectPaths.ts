interface PostLoginParams {
  intent?: string;
  clubId?: string;
  code?: string;
  redirectPath?: string;
}

/** 같은 사이트 안의 경로인지 여부. `//host`, `/\host`처럼 외부로 나가는 값은 제외 */
export function isSafeRedirectPath(path: string | null | undefined): path is string {
  // 브라우저는 `\`를 `/`로 읽고 탭·개행을 무시하므로, 그 뒤에 `//`가 되는 값까지 제외
  if (!path || !/^\/(?![\t\n\r]*[\\/])/.test(path)) return false;
  try {
    const base = 'http://internal.invalid';
    return new URL(path, base).origin === base;
  } catch {
    return false;
  }
}

export function getPostLoginUrl({ intent, clubId, code, redirectPath }: PostLoginParams): string {
  if (intent === 'join' && clubId && code) {
    const params = new URLSearchParams({ clubId, code });
    return `/joining?${params.toString()}`;
  }
  if (intent === 'join-no-code' && clubId) {
    return '/club/join';
  }
  if (isSafeRedirectPath(redirectPath)) {
    return redirectPath;
  }
  if (intent) {
    const params = new URLSearchParams({ intent });
    return `/hub?${params.toString()}`;
  }

  return '/hub';
}
