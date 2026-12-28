import { getPostLoginUrl, isSafeRedirectPath } from '@/lib/auth/redirectPaths';
import { decodeOAuthState, encodeOAuthState } from '@/lib/auth/oauthState';
import { buildSessionExpiredLoginPath } from '@/lib/auth/sessionExpired';

describe('로그인 후 복귀 경로', () => {
  it('만료된 화면의 경로와 쿼리가 로그인을 거쳐 그대로 복원된다', () => {
    const original = '/club1/board?category=3&q=a b';
    const loginUrl = new URL(buildSessionExpiredLoginPath(original), 'http://localhost');
    const redirectPath = loginUrl.searchParams.get('redirect') ?? undefined;
    const state = decodeOAuthState(encodeOAuthState({ redirectPath }) ?? null);

    expect(loginUrl.searchParams.get('expired')).toBe('true');
    expect(state).toEqual({ type: 'redirect', path: original });
    expect(getPostLoginUrl({ redirectPath })).toBe(original);
  });

  it.each([
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '//internal.invalid/board',
    '/\\internal.invalid/board',
    '/\t\n/internal.invalid/board',
    'https://evil.com',
    '',
    undefined,
  ])('외부로 나가는 경로 %p는 허브로 대체한다', (path) => {
    expect(isSafeRedirectPath(path)).toBe(false);
    expect(getPostLoginUrl({ redirectPath: path })).toBe('/hub');
  });
});
