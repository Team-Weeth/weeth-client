import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

let mockQuery = '';

jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockQuery),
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

describe('일정 모아보기 주소의 연·월', () => {
  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask', 'nextTick'] });
    jest.setSystemTime(new Date(2026, 7, 15));
  });
  afterEach(() => jest.useRealTimers());

  it.each([
    ['year=2026&month=6', '26년 6월', '2026-06-01T00:00:00'],
    ['year=2026&month=0', '26년 8월', '2026-08-01T00:00:00'],
    ['year=2026&month=13', '26년 8월', '2026-08-01T00:00:00'],
    ['year=abc&month=12', '26년 8월', '2026-08-01T00:00:00'],
  ])('%s로 접속하면 %s을 표시하고 조회한다', async (query, label, start) => {
    mockQuery = query;
    const requestedStarts: (string | null)[] = [];
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules', ({ request }) => {
        requestedStarts.push(new URL(request.url).searchParams.get('start'));
        return HttpResponse.json({
          code: 200,
          message: '성공',
          data: { eventCount: 0, sessionGroupCount: 0, schedules: [] },
        });
      }),
      http.get('/api/proxy/admin/clubs/:clubId/sessions', () =>
        HttpResponse.json({ code: 200, message: '성공', data: { thisWeek: [], sessions: [] } }),
      ),
    );

    render(<ScheduleOverviewContent />, { wrapper: createWrapper(createQueryClient()) });

    expect((await screen.findAllByText('아직 등록된 일정이 없어요')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(requestedStarts).toEqual([start]);
  });
});
