import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useSearchParams } from 'next/navigation';
import { CalendarMain } from '@/components/calendar/CalendarMain';
import { useCalendarStore } from '@/stores/useCalendarStore';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

let mockIsTablet = true;
const scheduleSearchParams = new URLSearchParams('id=99&type=SESSION') as unknown as ReturnType<
  typeof useSearchParams
>;
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => mockIsTablet }));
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
jest.mock('@/components/calendar/CalendarMobileView', () => ({ CalendarMobileView: () => null }));
jest.mock('@/components/calendar/CalendarDesktopView', () => ({
  CalendarDesktopView: () => null,
}));

function mockApis(creatorClubMemberId: number | null, attendeeId: number | null) {
  server.use(
    http.get('/api/proxy/clubs/:clubId/schedules/:id', () =>
      HttpResponse.json({
        code: 200,
        message: '성공',
        data: {
          id: 99,
          type: 'SESSION',
          title: '정기모임',
          start: '2026-06-01T10:00:00',
          end: '2026-06-01T12:00:00',
          creatorName: '홍길동',
          creatorClubMemberId,
          totalAttendees: 1,
          attendees: [{ clubMemberId: attendeeId, name: '김철수', role: 'USER' }],
        },
      }),
    ),
    http.get('/api/proxy/clubs/:clubId/members/:clubMemberId', ({ params }) =>
      HttpResponse.json({
        code: 200,
        message: '성공',
        data: {
          clubMemberId: Number(params.clubMemberId),
          name: '멤버',
          email: `member${params.clubMemberId}@weeth.kr`,
          memberRole: 'USER',
          cardinals: [7],
          postCount: 0,
        },
      }),
    ),
  );
}

async function renderCalendar() {
  render(<CalendarMain />, { wrapper: createWrapper(createQueryClient()) });
  await screen.findByText('홍길동');
  return userEvent.setup();
}

describe.each([
  ['PC 모달', true],
  ['모바일 화면', false],
])('유저 캘린더 멤버 상세 — %s', (_, isTablet) => {
  beforeEach(() => {
    mockIsTablet = isTablet;
    jest.mocked(useSearchParams).mockReturnValue(scheduleSearchParams);
    useCalendarStore.getState().reset();
  });

  it('주최자를 누르면 멤버 상세가 열리고, 닫으면 일정 상세가 남는다', async () => {
    mockApis(1, 2);
    const user = await renderCalendar();

    await user.click(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' }));

    expect(await screen.findByText('member1@weeth.kr')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '멤버 상세' })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' })).toHaveFocus(),
    );
  });

  it('클릭해도 버튼에 포커스가 가지 않는 브라우저(Safari)에서도 닫으면 누른 버튼으로 돌아간다', async () => {
    mockApis(1, 2);
    const user = await renderCalendar();
    const hostButton = screen.getByRole('button', { name: '홍길동 멤버 상세 보기' });

    // `user.click`과 달리 `element.click()`은 포커스를 옮기지 않음
    act(() => hostButton.click());
    await screen.findByRole('dialog', { name: '멤버 상세' });
    await user.keyboard('{Escape}');

    await waitFor(() => expect(hostButton).toHaveFocus());
  });

  it('참석자 목록에서 누른 참석자의 멤버 상세를 열고, 닫으면 목록이 남는다', async () => {
    mockApis(1, 2);
    const user = await renderCalendar();

    await user.click(screen.getByRole('button', { name: '참석자 1명 목록 보기' }));
    await user.click(screen.getByRole('button', { name: '김철수 멤버 상세 보기' }));

    expect(await screen.findByText('member2@weeth.kr')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '닫기' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '김철수 멤버 상세 보기' })).toHaveFocus(),
    );
  });

  it('멤버 id가 없으면 누를 수 없다', async () => {
    mockApis(null, null);
    const user = await renderCalendar();

    expect(screen.queryByRole('button', { name: '홍길동 멤버 상세 보기' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '참석자 1명 목록 보기' }));

    expect(screen.getByText('김철수')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '김철수 멤버 상세 보기' })).not.toBeInTheDocument();
  });

  it('일정 상세가 닫히면 멤버 상세도 함께 닫히고 상태가 초기화된다', async () => {
    mockApis(1, 2);
    const user = await renderCalendar();
    await user.click(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' }));
    await screen.findByRole('dialog', { name: '멤버 상세' });

    act(() => useCalendarStore.getState().closeScheduleDetail());

    expect(screen.queryByRole('dialog', { name: '멤버 상세' })).not.toBeInTheDocument();
    expect(useCalendarStore.getState().memberDetailId).toBeNull();
  });
});
