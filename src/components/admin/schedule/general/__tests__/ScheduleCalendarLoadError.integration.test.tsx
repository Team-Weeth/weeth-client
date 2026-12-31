import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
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
// 달력 영역만 검증. 같은 안내가 모바일·PC에 중복으로 그려지지 않도록 모바일 화면은 제외
jest.mock('@/components/admin/schedule/general/AdminScheduleMobileScreen', () => ({
  AdminScheduleMobileScreen: () => null,
}));

const ERROR_MESSAGE = '일정을 불러오지 못했습니다.';
const WAIT = { timeout: 4000 };
const failing = { calendar: false, upcoming: false };
let responseGate: Promise<void> = Promise.resolve();
const requests = { calendar: 0, upcoming: 0 };

function renderContent() {
  const queryClient = createQueryClient();
  render(
    <TooltipProvider>
      <ScheduleManagementContent />
    </TooltipProvider>,
    { wrapper: createWrapper(queryClient) },
  );
  return { user: userEvent.setup(), queryClient };
}

describe('일정 관리 달력 조회 실패', () => {
  beforeEach(() => {
    Object.assign(failing, { calendar: false, upcoming: false });
    Object.assign(requests, { calendar: 0, upcoming: 0 });
    responseGate = Promise.resolve();
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules', async ({ request }) => {
        const { searchParams } = new URL(request.url);
        const start = new Date(searchParams.get('start')!);
        const end = new Date(searchParams.get('end')!);
        // 다가오는 일정은 1년, 달력은 6주 범위로 조회
        const kind = end.getTime() - start.getTime() > 100 * 86_400_000 ? 'upcoming' : 'calendar';
        requests[kind] += 1;
        await responseGate;
        return failing[kind]
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({
              code: 200,
              message: '성공',
              data: { eventCount: 0, sessionGroupCount: 0, schedules: [] },
            });
      }),
    );
  });

  afterEach(() => onlineManager.setOnline(true));

  it('달력과 다가오는 일정이 모두 실패하면 버튼 하나로 함께 재조회해 달력을 복구한다', async () => {
    Object.assign(failing, { calendar: true, upcoming: true });
    const { user } = renderContent();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent(ERROR_MESSAGE);
    await waitFor(() => expect(screen.getAllByText(ERROR_MESSAGE)).toHaveLength(2), WAIT);
    const before = { ...requests };
    Object.assign(failing, { calendar: false, upcoming: false });
    let respond = () => {};
    responseGate = new Promise((resolve) => {
      respond = resolve;
    });
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(screen.getByRole('status', { name: '일정을 불러오는 중' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
    respond();

    // 달력 그리드와 미니 달력 모두 날짜 버튼을 표시하므로 그리드 유무는 스켈레톤·안내가 사라진 것으로 확인
    expect(await screen.findByText('일정이 없습니다.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: '일정을 불러오는 중' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByText(ERROR_MESSAGE)).not.toBeInTheDocument();
    expect(requests).toEqual({ calendar: before.calendar + 1, upcoming: before.upcoming + 1 });
  });

  it('다가오는 일정만 실패하면 달력은 그대로 두고 패널에서 다시 시도한다', async () => {
    failing.upcoming = true;
    const { user } = renderContent();

    const retry = await screen.findByRole('button', { name: '다시 시도' }, WAIT);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    failing.upcoming = false;
    await user.click(retry);

    expect(await screen.findByText('일정이 없습니다.')).toBeInTheDocument();
  });

  it('오프라인이어도 조회를 보류하지 않고 실패 안내를 표시한다', async () => {
    onlineManager.setOnline(false);
    failing.calendar = true;
    renderContent();

    expect(await screen.findByRole('alert', {}, WAIT)).toHaveTextContent(ERROR_MESSAGE);
  });

  it('달력을 표시한 뒤 재조회만 실패하면 달력을 유지한다', async () => {
    const { queryClient } = renderContent();
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: '일정을 불러오는 중' })).not.toBeInTheDocument(),
    );
    failing.calendar = true;
    await act(() =>
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules('club-1') }),
    );

    expect(requests.calendar).toBeGreaterThan(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
