/** @jest-environment node */

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { apiServer } from '@/lib/apis/server';

jest.mock('next/headers', () => ({ cookies: jest.fn(), headers: jest.fn() }));

const RETURN_PATH = encodeURIComponent('/club1/board?q=1');

beforeEach(() => {
  jest.mocked(redirect).mockImplementation((url) => {
    throw new Error(`redirect:${url}`);
  });
});

function mockRequest(tokens: Record<string, string>, extraHeaders: Record<string, string> = {}) {
  const store = new Map(Object.entries(tokens));
  jest.mocked(cookies).mockResolvedValue({
    has: (key: string) => store.has(key),
    get: (key: string) => (store.has(key) ? { name: key, value: store.get(key) } : undefined),
    set: (key: string, value: string) => store.set(key, value),
    delete: (key: string) => store.delete(key),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
  jest
    .mocked(headers)
    .mockResolvedValue(
      new Headers({ 'x-pathname': '/club1/board', 'x-search': '?q=1', ...extraHeaders }),
    );
  return store;
}

/** 갱신 요청과 `alive` 토큰만 지정한 상태로 응답하고 나머지 API는 401 */
function mockBackend(refreshStatus: number) {
  jest.mocked(fetch).mockImplementation(async (url, init) => {
    if (String(url).endsWith('/users/social/refresh')) {
      const tokens = { accessToken: 'alive', refreshToken: 'next' };
      return new Response(JSON.stringify({ data: tokens }), { status: refreshStatus });
    }
    const { Authorization } = init?.headers as Record<string, string>;
    return Authorization === 'Bearer alive'
      ? new Response(JSON.stringify({ data: 'ok' }))
      : new Response('{}', { status: 401 });
  });
}

describe('apiServer 401 처리', () => {
  beforeEach(() => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ['무효한 액세스 토큰만 있음', { access_token: 'dead' }, {}],
    ['proxy에서 갱신 실패', {}, { 'x-session-expired': 'true' }],
  ])('%s: 만료 안내와 원래 경로로 이동한다', async (_, tokens, extraHeaders) => {
    mockRequest(tokens as Record<string, string>, extraHeaders as Record<string, string>);

    await expect(apiServer.get('/clubs')).rejects.toThrow(
      `redirect:/login?expired=true&redirect=${RETURN_PATH}`,
    );
  });

  it('로그인한 적 없으면 만료 표시 없이 이동한다', async () => {
    mockRequest({});

    await expect(apiServer.get('/clubs')).rejects.toThrow(
      `redirect:/login?redirect=${RETURN_PATH}`,
    );
  });

  it('갱신 토큰이 있으면 원래 경로를 담아 갱신부터 시도한다', async () => {
    mockRequest({ access_token: 'dead', refresh_token: 'alive' });

    await expect(apiServer.get('/clubs')).rejects.toThrow(
      `redirect:/api/proxy/auth/refresh?redirect=${RETURN_PATH}`,
    );
  });

  describe('서버 액션', () => {
    const ACTION_HEADERS = { 'next-action': 'id' };

    it.each([
      ['무효한 액세스 토큰', { access_token: 'dead', refresh_token: 'refresh' }],
      ['액세스 토큰 쿠키 없음', { refresh_token: 'refresh' }],
    ])('%s: 이동 없이 갱신하고 원래 요청을 이어간다', async (_, tokens) => {
      const store = mockRequest(tokens as Record<string, string>, ACTION_HEADERS);
      mockBackend(200);

      await expect(apiServer.post('/posts', {})).resolves.toEqual({ data: 'ok' });
      expect(Object.fromEntries(store)).toEqual({ access_token: 'alive', refresh_token: 'next' });
    });

    it('갱신이 거절되면 쿠키를 지우고 만료 안내로 이동한다', async () => {
      const store = mockRequest({ access_token: 'dead', refresh_token: 'dead' }, ACTION_HEADERS);
      mockBackend(401);

      await expect(apiServer.post('/posts', {})).rejects.toThrow(
        `redirect:/login?expired=true&redirect=${RETURN_PATH}`,
      );
      expect(store.size).toBe(0);
    });

    it('갱신 서버가 일시 장애면 쿠키를 유지하고 오류를 던진다', async () => {
      const store = mockRequest({ access_token: 'dead', refresh_token: 'refresh' }, ACTION_HEADERS);
      mockBackend(503);

      await expect(apiServer.post('/posts', {})).rejects.toMatchObject({ status: 502 });
      expect(store.size).toBe(2);
    });

    it('액션 뒤 렌더 단계처럼 쿠키를 쓸 수 없으면 토큰을 교체하지 않고 갱신 라우트로 이동한다', async () => {
      mockRequest({ access_token: 'dead', refresh_token: 'refresh' }, ACTION_HEADERS);
      mockBackend(200);
      const cookieStore = await cookies();
      cookieStore.set = () => {
        throw new Error('ReadonlyRequestCookiesError');
      };

      await expect(apiServer.get('/clubs')).rejects.toThrow(
        `redirect:/api/proxy/auth/refresh?redirect=${RETURN_PATH}`,
      );
      expect(fetch).not.toHaveBeenCalledWith(
        expect.stringContaining('/users/social/refresh'),
        expect.anything(),
      );
    });
  });
});
