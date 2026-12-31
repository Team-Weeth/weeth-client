/** @jest-environment node */

import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';

import { GET, POST } from '@/app/api/proxy/auth/refresh/route';

jest.mock('next/headers', () => ({ cookies: jest.fn() }));

const setCookie = jest.fn();

function mockRefreshToken(value?: string) {
  jest.mocked(cookies).mockResolvedValue({
    get: () => (value ? { name: 'refresh_token', value } : undefined),
    set: setCookie,
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

function mockBackend(status: number, body: unknown = {}) {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe('토큰 갱신 라우트', () => {
  beforeEach(() => {
    setCookie.mockClear();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockRefreshToken('refresh');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([400, 401, 403])(
    '백엔드가 %i로 거절하면 401로 응답하고 쿠키를 지운다',
    async (status) => {
      mockBackend(status);
      const response = await POST();

      expect(response.status).toBe(401);
      expect(response.headers.get('set-cookie')).toContain('refresh_token=;');
    },
  );

  it('갱신 토큰이 없으면 401로 응답한다', async () => {
    mockRefreshToken();

    expect((await POST()).status).toBe(401);
  });

  it.each([429, 500, 503])(
    '백엔드 %i 일시 오류면 쿠키를 유지하고 502로 응답한다',
    async (status) => {
      mockBackend(status);
      const response = await POST();

      expect(response.status).toBe(502);
      expect(response.headers.get('set-cookie')).toBeNull();
    },
  );

  it('백엔드 네트워크 오류면 쿠키를 유지하고 502로 응답한다', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network'));
    const response = await POST();

    expect(response.status).toBe(502);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('예상하지 못한 오류에도 쿠키를 유지한다', async () => {
    jest.mocked(cookies).mockRejectedValue(new Error('unexpected'));
    const response = await POST();

    expect(response.status).toBe(500);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('갱신에 성공하면 새 토큰을 저장한다', async () => {
    mockBackend(200, { data: { accessToken: 'new-access', refreshToken: 'new-refresh' } });

    expect((await POST()).status).toBe(200);
    expect(setCookie).toHaveBeenCalledWith('access_token', 'new-access', expect.anything());
    expect(setCookie).toHaveBeenCalledWith('refresh_token', 'new-refresh', expect.anything());
  });

  it('GET 갱신이 거절되면 만료 안내와 원래 경로를 담아 로그인으로 보낸다', async () => {
    mockBackend(401);
    const response = await GET(
      new NextRequest('http://localhost/api/proxy/auth/refresh?redirect=%2Fclub1%2Fboard%3Fq%3D1'),
    );

    expect(response.headers.get('location')).toContain(
      '/login?expired=true&redirect=%2Fclub1%2Fboard%3Fq%3D1',
    );
  });
});
