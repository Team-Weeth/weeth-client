/** @jest-environment node */

import { NextRequest } from 'next/server';

import { requestTokenRefresh } from '@/lib/apis/refresh';
import { proxy } from '@/proxy';

jest.mock('@/lib/apis/refresh', () => ({
  ...jest.requireActual('@/lib/apis/refresh'),
  requestTokenRefresh: jest.fn(),
}));

function requestPage(path: string, cookie = '', headers: Record<string, string> = {}) {
  return proxy(new NextRequest(`http://localhost${path}`, { headers: { cookie, ...headers } }));
}

/** NextResponse.next가 덮어쓴 요청 헤더 */
function forwardedHeader(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name}`);
}

describe('proxy 로그인 만료 처리', () => {
  beforeEach(() => {
    jest.mocked(requestTokenRefresh).mockReset().mockResolvedValue(null);
  });

  it('비공개 화면에서 갱신에 실패하면 만료 안내와 원래 경로를 담아 로그인으로 보낸다', async () => {
    const response = await requestPage('/hub?a=1', 'refresh_token=dead');

    expect(response.headers.get('location')).toBe(
      'http://localhost/login?expired=true&redirect=%2Fhub%3Fa%3D1',
    );
    expect(response.cookies.get('refresh_token')?.value).toBe('');
  });

  it('토큰이 없던 방문자에게는 만료 표시 없이 원래 경로만 전달한다', async () => {
    const response = await requestPage('/hub?a=1');

    expect(response.headers.get('location')).toBe('http://localhost/login?redirect=%2Fhub%3Fa%3D1');
  });

  it('동아리 화면에서 갱신에 실패하면 만료 여부와 원래 경로를 헤더로 전달한다', async () => {
    const response = await requestPage('/club1/board?q=1', 'refresh_token=dead');

    expect(forwardedHeader(response, 'x-session-expired')).toBe('true');
    expect(forwardedHeader(response, 'x-pathname')).toBe('/club1/board');
    expect(forwardedHeader(response, 'x-search')).toBe('?q=1');
  });

  it('외부에서 보낸 만료 헤더는 전달하지 않는다', async () => {
    const response = await requestPage('/club1/board', 'access_token=a', {
      'x-session-expired': 'true',
    });

    expect(forwardedHeader(response, 'x-session-expired')).toBeNull();
  });

  it.each(['/club/select', '/hub', '/backoffice'])('%s의 현재 경로를 전달한다', async (path) => {
    const response = await requestPage(`${path}?a=1`, 'access_token=a');

    expect(forwardedHeader(response, 'x-pathname')).toBe(path);
    expect(forwardedHeader(response, 'x-search')).toBe('?a=1');
  });

  it('로그인 화면은 복귀 경로로 전달하지 않는다', async () => {
    const response = await requestPage('/login?expired=true');

    expect(forwardedHeader(response, 'x-pathname')).toBeNull();
  });
});
