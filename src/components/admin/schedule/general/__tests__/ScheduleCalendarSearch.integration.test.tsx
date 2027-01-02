import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { TooltipProvider } from '@/components/ui/Tooltip';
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
jest.mock('@/components/admin/schedule/general/AdminScheduleMobileScreen', () => ({
  AdminScheduleMobileScreen: () => null,
}));

const CALENDAR_NOTICE = '이 달에는 검색 결과가 없어요';
const UPCOMING_NOTICE = '검색 결과가 없어요';
// 앱은 다가오는 일정을 KST 기준으로 거르므로, 실행 환경의 시간대와 무관하게 같은 날짜가 되도록 KST 정오로 고정
const TODAY = '2026-12-15';
const FAKE_TIMERS_KEEP_REAL = [
  'nextTick',
  'queueMicrotask',
  'setImmediate',
  'clearImmediate',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'performance',
] as const;

describe('일정 관리 달력 검색', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(`${TODAY}T12:00:00+09:00`),
      doNotFake: [...FAKE_TIMERS_KEEP_REAL],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  async function renderContent() {
    const day = TODAY;
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules', () =>
        HttpResponse.json({
          code: 200,
          message: '성공',
          data: {
            eventCount: 1,
            sessionGroupCount: 0,
            schedules: [
              {
                id: 1,
                type: 'EVENT',
                title: '팀 회의',
                location: '회의실',
                cardinal: 7,
                start: `${day}T00:00:00`,
                end: `${day}T23:59:59`,
              },
            ],
          },
        }),
      ),
    );
    render(
      <TooltipProvider>
        <ScheduleManagementContent />
      </TooltipProvider>,
      { wrapper: createWrapper(createQueryClient()) },
    );
    await screen.findAllByText('팀 회의');
    return userEvent.setup();
  }

  it('검색 결과가 없으면 달력과 다가오는 일정에 안내하고, 결과가 있으면 숨긴다', async () => {
    const user = await renderContent();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox'), '없는 일정');
    expect(screen.getByRole('status')).toHaveTextContent(CALENDAR_NOTICE);
    expect(screen.getByText(UPCOMING_NOTICE)).toBeInTheDocument();

    await user.clear(screen.getByRole('textbox'));
    await user.type(screen.getByRole('textbox'), '회의');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(UPCOMING_NOTICE)).not.toBeInTheDocument();
  });

  it('공백만 입력하면 검색으로 보지 않고 전체 일정을 유지한다', async () => {
    const user = await renderContent();

    await user.type(screen.getByRole('textbox'), '   ');

    expect(screen.getAllByText('팀 회의').length).toBeGreaterThan(0);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('일정이 없어도 검색 중이 아니면 검색 안내를 표시하지 않는다', async () => {
    const user = await renderContent();

    await user.click(screen.getByRole('button', { name: /^세션/ }));

    expect(screen.getByText('일정이 없습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
