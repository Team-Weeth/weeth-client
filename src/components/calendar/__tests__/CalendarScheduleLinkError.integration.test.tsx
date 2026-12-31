import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { CalendarMain } from '@/components/calendar/CalendarMain';
import { useCalendarStore } from '@/stores/useCalendarStore';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

let mockIsTablet = true;
let mockQuery = '';
const mockReplace = jest.fn();
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => mockIsTablet }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => '/club-1/calendar',
  useParams: () => ({ clubId: 'club-1' }),
  useSearchParams: () => new URLSearchParams(mockQuery),
}));
jest.mock('@/stores', () => ({
  ...jest.requireActual('@/stores'),
  useClubId: () => 'club-1',
}));
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    cardinals: [],
    activeCardinal: null,
    setSelectedCardinalId: jest.fn(),
  }),
}));
// 상세 안내만 확인하므로 달력 본문은 제외
jest.mock('@/components/calendar/CalendarMobileView', () => ({ CalendarMobileView: () => null }));
jest.mock('@/components/calendar/CalendarDesktopView', () => ({
  CalendarDesktopView: () => null,
}));

const WAIT = { timeout: 4000 };
const DETAIL_URL = '/api/proxy/clubs/:clubId/schedules/:id';
const DETAIL = {
  id: 99,
  type: 'EVENT',
  title: '공유된 일정',
  start: '2026-06-01T10:00:00',
  end: '2026-06-01T12:00:00',
  location: '회의실',
  content: '',
  cardinal: 7,
  totalAttendees: 0,
  attendees: [],
};

function respondWith(status: number) {
  let count = 0;
  server.use(
    http.get(DETAIL_URL, () => {
      count += 1;
      return HttpResponse.json(
        { code: status === 200 ? 200 : 20800, message: '', data: status === 200 ? DETAIL : null },
        { status },
      );
    }),
  );
  return () => count;
}

function openLink() {
  mockQuery = 'id=99&type=EVENT';
  const view = render(<CalendarMain />, { wrapper: createWrapper(createQueryClient()) });
  mockReplace.mockImplementation((url: string) => {
    mockQuery = url.split('?')[1] ?? '';
    view.rerender(<CalendarMain />);
  });
  return userEvent.setup();
}

describe('공유 링크로 연 일정 조회 실패', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    useCalendarStore.getState().reset();
  });

  it.each([
    ['PC 모달', true],
    ['모바일 화면', false],
  ])(
    '%s: 없는 일정이면 다시 요청하지 않고 안내하며, 닫으면 주소에서도 지운다',
    async (_, isTablet) => {
      mockIsTablet = isTablet;
      const getCount = respondWith(404);
      const user = openLink();

      expect(await screen.findByText('일정을 열 수 없어요')).toBeInTheDocument();
      expect(getCount()).toBe(1);
      expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '닫기' }));

      expect(mockReplace).toHaveBeenLastCalledWith('/club-1/calendar');
      await waitFor(() =>
        expect(screen.queryByText('일정을 열 수 없어요')).not.toBeInTheDocument(),
      );
    },
  );

  it('서버 오류면 다시 시도할 수 있고, 성공하면 상세를 표시한다', async () => {
    mockIsTablet = true;
    respondWith(500);
    const user = openLink();
    const retry = await screen.findByRole('button', { name: '다시 시도' }, WAIT);
    expect(screen.getByText('일정을 불러오지 못했어요')).toBeInTheDocument();

    respondWith(200);
    await user.click(retry);

    expect(await screen.findByRole('alertdialog', { name: '공유된 일정' })).toBeInTheDocument();
    expect(screen.queryByText('일정을 불러오지 못했어요')).not.toBeInTheDocument();
  });

  it('정상 링크는 상세를 표시한다', async () => {
    mockIsTablet = true;
    respondWith(200);
    openLink();

    expect(await screen.findByRole('alertdialog', { name: '공유된 일정' })).toBeInTheDocument();
    expect(screen.queryByText('일정을 열 수 없어요')).not.toBeInTheDocument();
  });
});
