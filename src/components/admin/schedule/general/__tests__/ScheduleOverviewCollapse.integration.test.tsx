import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams('year=2026&month=6'),
}));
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

function createGroup(groupId: number, title: string, month: string) {
  const sessions = ['05', '12'].map((day, index) => ({
    id: groupId * 10 + index,
    cardinal: 7,
    title: `${title} ${index + 1}회차`,
    start: `2026-${month}-${day}T19:00:00`,
    end: `2026-${month}-${day}T21:00:00`,
    status: 'SCHEDULED',
  }));
  return {
    groupId,
    title,
    recurrenceType: 'WEEKLY',
    recurrenceDescription: null,
    startDate: `2026-${month}-05`,
    endDate: `2026-${month}-12`,
    completedCount: 0,
    totalCount: 2,
    status: 'SCHEDULED',
    sessions,
  };
}

const GROUPS: Record<string, ReturnType<typeof createGroup>[]> = {
  '06': [createGroup(1, '6월 세션', '06')],
  '07': [createGroup(2, '7월 세션', '07')],
};

function getToggleNames() {
  return screen.getAllByRole('button', { name: /^회차 (접기|펼치기)$/ }).map((b) => b.textContent);
}

// jsdom에는 CSS가 없어 PC 표와 모바일 카드가 함께 렌더링되므로, 두 화면의 버튼을 한 번에 확인
describe('일정 모아보기 회차 접힘', () => {
  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  async function renderSessionTab() {
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules', () =>
        HttpResponse.json({
          code: 200,
          message: '성공',
          data: { eventCount: 0, sessionGroupCount: 1, schedules: [] },
        }),
      ),
      http.get('/api/proxy/admin/clubs/:clubId/sessions', ({ request }) => {
        const month = decodeURIComponent(request.url).match(/2026-(\d{2})-01/)?.[1] ?? '';
        return HttpResponse.json({
          code: 200,
          message: '성공',
          data: { thisWeek: [], sessions: GROUPS[month] ?? [] },
        });
      }),
    );
    render(<ScheduleOverviewContent />, { wrapper: createWrapper(createQueryClient()) });
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /^세션/ }));
    await waitFor(() => expect(screen.getAllByText('6월 세션')).toHaveLength(2));
    return user;
  }

  it('월을 이동했다 돌아와도 접은 그룹은 접힌 채, 다른 그룹은 펼친 채로 표시한다', async () => {
    const user = await renderSessionTab();
    expect(getToggleNames()).toEqual(['회차 접기', '회차 접기']);
    await user.click(screen.getAllByRole('button', { name: '회차 접기' })[0]);
    expect(getToggleNames()).toEqual(['회차 펼치기', '회차 펼치기']);

    await user.click(screen.getAllByRole('button', { name: '다음 달' })[0]);
    expect(screen.queryByText('6월 세션')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText('7월 세션')).toHaveLength(2));
    expect(getToggleNames()).toEqual(['회차 접기', '회차 접기']);

    await user.click(screen.getAllByRole('button', { name: '이전 달' })[0]);
    await waitFor(() => expect(screen.getAllByText('6월 세션')).toHaveLength(2));
    expect(getToggleNames()).toEqual(['회차 펼치기', '회차 펼치기']);
  });

  it('탭을 바꿨다 돌아와도 접은 상태를 유지한다', async () => {
    const user = await renderSessionTab();
    await user.click(screen.getAllByRole('button', { name: '회차 접기' })[0]);

    await user.click(screen.getByRole('tab', { name: /^일반 일정/ }));
    await user.click(screen.getByRole('tab', { name: /^세션/ }));

    expect(getToggleNames()).toEqual(['회차 펼치기', '회차 펼치기']);
  });
});
