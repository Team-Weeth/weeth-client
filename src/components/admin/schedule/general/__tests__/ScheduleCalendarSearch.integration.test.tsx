import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import { toDateInputValue } from '@/utils/shared/date';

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

describe('일정 관리 달력 검색', () => {
  async function renderContent() {
    const today = new Date();
    // 화면은 KST로 종료 여부를 판정하므로, 실행 환경이 UTC여도 끝난 일정이 되지 않도록 다음 날까지로 설정
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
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
                start: `${toDateInputValue(today)}T00:00:00`,
                end: `${toDateInputValue(tomorrow)}T23:59:59`,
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
