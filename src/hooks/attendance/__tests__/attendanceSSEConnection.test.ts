import { subscribe } from '@/hooks/attendance/attendanceSSEConnection';
import { refreshAuthTokens } from '@/lib/apis/client';
import { redirectToSessionExpiredLogin } from '@/lib/auth/sessionExpired';

jest.mock('@/lib/apis/client', () => ({
  refreshAuthTokens: jest.fn(),
  isRefreshRejected: (error: Error) => error.message === 'rejected',
}));
jest.mock('@/lib/auth/sessionExpired', () => ({ redirectToSessionExpiredLogin: jest.fn() }));

const TOKEN_URL = '/api/auth/token';

describe('출석 SSE 토큰 만료 처리', () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn();
  let unsubscribe: () => void;

  function mockStatuses(tokenStatus: number, streamStatus: number) {
    fetchMock.mockImplementation(async (url: string) => {
      const status = url === TOKEN_URL ? tokenStatus : streamStatus;
      return { status, ok: status < 400, json: async () => ({ accessToken: 'token' }) };
    });
  }

  async function connect() {
    unsubscribe = subscribe('club1', jest.fn());
    await jest.advanceTimersByTimeAsync(0);
  }

  function countTokenRequests() {
    return fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL).length;
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    globalThis.fetch = fetchMock;
    jest.mocked(refreshAuthTokens).mockResolvedValue(undefined);
  });

  afterEach(() => {
    unsubscribe();
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
    globalThis.fetch = originalFetch;
  });

  it.each([
    ['토큰 쿠키 만료', 401, 200],
    ['스트림 401', 200, 401],
  ])('%s: 갱신에 성공하면 로그인으로 보내지 않고 다시 연결한다', async (_, token, stream) => {
    mockStatuses(token, stream);
    await connect();

    expect(refreshAuthTokens).toHaveBeenCalledTimes(1);
    // 재연결 시에는 권한 없음(403)으로 종료해 스트림 읽기를 생략
    mockStatuses(200, 403);
    await jest.advanceTimersByTimeAsync(1000);

    expect(countTokenRequests()).toBe(2);
    expect(redirectToSessionExpiredLogin).not.toHaveBeenCalled();
  });

  it('갱신이 거절되면 만료 안내로 이동하고 재시도하지 않는다', async () => {
    mockStatuses(401, 200);
    jest.mocked(refreshAuthTokens).mockRejectedValue(new Error('rejected'));
    await connect();
    await jest.advanceTimersByTimeAsync(60_000);

    expect(redirectToSessionExpiredLogin).toHaveBeenCalledTimes(1);
    expect(countTokenRequests()).toBe(1);
  });

  it('갱신이 네트워크 오류로 실패하면 이동하지 않고 재시도한다', async () => {
    mockStatuses(401, 200);
    jest.mocked(refreshAuthTokens).mockRejectedValue(new Error('network'));
    await connect();
    await jest.advanceTimersByTimeAsync(1000);

    expect(redirectToSessionExpiredLogin).not.toHaveBeenCalled();
    expect(countTokenRequests()).toBe(2);
  });

  it('갱신 후에도 401이 이어지면 최대 횟수까지만 재시도한다', async () => {
    mockStatuses(200, 401);
    await connect();
    await jest.advanceTimersByTimeAsync(10 * 60_000);

    expect(countTokenRequests()).toBe(11);
  });

  it('갱신을 기다리는 동안 구독이 해제되면 네트워크 오류가 나도 다시 연결하지 않는다', async () => {
    mockStatuses(401, 200);
    let fail: (error: Error) => void = () => {};
    jest
      .mocked(refreshAuthTokens)
      .mockReturnValue(new Promise<void>((_, reject) => (fail = reject)));
    await connect();
    unsubscribe();
    await jest.advanceTimersByTimeAsync(0);
    fail(new Error('network'));
    await jest.advanceTimersByTimeAsync(60_000);
    unsubscribe = () => {};

    expect(countTokenRequests()).toBe(1);
  });
});
