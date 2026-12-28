import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1', useUserRole: () => 'ADMIN' }));
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => true }));
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    cardinals: [],
    selectedCardinalId: null,
    setSelectedCardinalId: jest.fn(),
    activeCardinal: undefined,
  }),
}));
// 같은 안내가 모바일·PC에 중복으로 그려지지 않도록 모바일 화면은 제외
jest.mock('@/components/admin/schedule/general/MobileScheduleOverview', () => ({
  MobileScheduleOverview: () => null,
}));

const WAIT = { timeout: 4000 };
let failing = false;
let requestCount = 0;

function respond(data: object) {
  requestCount += 1;
  return failing
    ? new HttpResponse(null, { status: 500 })
    : HttpResponse.json({ code: 200, message: '성공', data });
}

function renderOverview() {
  const queryClient = createQueryClient();
  render(<ScheduleOverviewContent />, { wrapper: createWrapper(queryClient) });
  return { user: userEvent.setup(), queryClient };
}

describe('일정 모아보기 조회 실패', () => {
  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  beforeEach(() => {
    failing = false;
    requestCount = 0;
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules', () =>
        respond({ eventCount: 0, sessionGroupCount: 0, schedules: [] }),
      ),
      http.get('/api/proxy/admin/clubs/:clubId/sessions', () =>
        respond({ thisWeek: [], sessions: [] }),
      ),
    );
  });

  afterEach(() => onlineManager.setOnline(true));

  it('오프라인에서 두 탭 모두 빈 목록 대신 실패를 안내하고 탭 개수를 숨긴다', async () => {
    onlineManager.setOnline(false);
    failing = true;
    const { user } = renderOverview();

    expect(await screen.findByText('일정을 불러오지 못했습니다.', {}, WAIT)).toBeInTheDocument();
    expect(screen.queryByText(/아직 등록된/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '세션' }));

    expect(await screen.findByText('세션을 불러오지 못했습니다.', {}, WAIT)).toBeInTheDocument();
    expect(screen.queryByText(/아직 등록된/)).not.toBeInTheDocument();
  });

  it('다시 시도하면 목록을 복구한다', async () => {
    failing = true;
    const { user } = renderOverview();
    const retry = await screen.findByRole('button', { name: '다시 시도' }, WAIT);

    failing = false;
    await user.click(retry);

    expect(await screen.findByText('아직 등록된 일정이 없어요')).toBeInTheDocument();
  });

  it('목록을 표시한 뒤 재조회만 실패하면 목록을 유지한다', async () => {
    const { queryClient } = renderOverview();
    await screen.findByText('아직 등록된 일정이 없어요');
    const before = requestCount;

    failing = true;
    await act(() =>
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules('club-1') }),
    );

    await waitFor(() => expect(requestCount).toBeGreaterThan(before));
    expect(screen.getByText('아직 등록된 일정이 없어요')).toBeInTheDocument();
    expect(screen.queryByText('일정을 불러오지 못했습니다.')).not.toBeInTheDocument();
  });
});
