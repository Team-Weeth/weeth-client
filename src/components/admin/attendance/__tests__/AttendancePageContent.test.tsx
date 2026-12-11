import { render, screen } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import { http, HttpResponse } from 'msw';
import { AttendancePageContent } from '@/components/admin/attendance/AttendancePageContent';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/hooks/useNavigationGuard', () => ({
  useNavigationGuard: () => ({ open: false, onConfirm: jest.fn(), onCancel: jest.fn() }),
}));
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    cardinals: [],
    setSelectedCardinalId: jest.fn(),
    activeCardinal: undefined,
  }),
}));

const requestedSessionIds: string[] = [];
const scrollIntoView = jest.fn();

function createSession(id: number, title: string) {
  return {
    id,
    cardinal: 7,
    title,
    start: '2026-06-05T19:00:00',
    end: '2026-06-05T21:00:00',
    status: 'CLOSED',
  };
}

async function renderPage(query: string) {
  jest.mocked(useSearchParams).mockReturnValue(new URLSearchParams(query) as never);
  render(<AttendancePageContent />, { wrapper: createWrapper(createQueryClient()) });
  await screen.findByText('1회차');
}

describe('AttendancePageContent', () => {
  beforeEach(() => {
    requestedSessionIds.length = 0;
    scrollIntoView.mockClear();
    // jsdom에는 scrollIntoView가 없음
    Element.prototype.scrollIntoView = scrollIntoView;
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/sessions', () =>
        HttpResponse.json({
          code: 200,
          message: '성공',
          data: {
            thisWeek: [],
            sessions: [{ sessions: [createSession(10, '1회차'), createSession(11, '2회차')] }],
          },
        }),
      ),
      http.get('/api/proxy/admin/clubs/:clubId/attendances/:sessionId', ({ params }) => {
        requestedSessionIds.push(String(params.sessionId));
        return HttpResponse.json({
          code: 200,
          message: '성공',
          data: [
            { id: 1, name: '홍길동', department: '컴퓨터공학과', studentId: '1', status: 'ATTEND' },
          ],
        });
      }),
    );
  });

  it('sessionId에 해당하는 세션 카드만 펼치고 그 카드로 스크롤한다', async () => {
    await renderPage('sessionId=11');

    expect(await screen.findByText('홍길동')).toBeInTheDocument();
    expect(requestedSessionIds).toEqual(['11']);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    const scrolledCard = scrollIntoView.mock.contexts[0] as HTMLElement;
    expect(scrolledCard).toHaveTextContent('2회차');
    expect(scrolledCard).not.toHaveTextContent('1회차');
  });

  it.each(['', 'sessionId=999', 'sessionId=abc'])(
    '열 세션이 없으면(%p) 모든 카드를 접어 둔다',
    async (query) => {
      await renderPage(query);

      expect(screen.queryByRole('button', { name: '수정' })).not.toBeInTheDocument();
      expect(scrollIntoView).not.toHaveBeenCalled();
    },
  );
});
