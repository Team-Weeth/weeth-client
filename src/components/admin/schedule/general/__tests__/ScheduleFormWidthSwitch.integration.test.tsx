import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { server } from '@/mocks/server';
import { createQueryClient, createWrapper } from '@/test-utils/query';

let mockIsTablet = false;
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => mockIsTablet }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams('year=2026&month=6'),
  usePathname: () => '/club-1/admin/schedule/overview',
  useParams: () => ({ clubId: 'club-1' }),
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1', useUserRole: () => 'ADMIN' }));
jest.mock('@/stores/useToastStore', () => ({
  toast: jest.fn(),
  toastError: jest.fn(),
  toastSuccess: jest.fn(),
}));

const CARDINALS = [
  { id: 1, cardinalNumber: 7 },
  { id: 2, cardinalNumber: 8 },
];
jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: CARDINALS }),
}));
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    cardinals: CARDINALS,
    setSelectedCardinalId: jest.fn(),
    activeCardinal: undefined,
  }),
}));

const API = '/api/proxy/admin/clubs/:clubId';
const EVENT = {
  id: 1,
  title: '팀 회의',
  type: 'EVENT',
  start: '2026-06-01T10:00:00',
  end: '2026-06-01T12:00:00',
  location: '회의실 A',
  cardinal: 7,
};

const ok = (data: unknown) => HttpResponse.json({ code: 200, message: '성공', data });

function renderAt(width: 'mobile' | 'tablet') {
  mockIsTablet = width === 'tablet';
  const view = render(<ScheduleOverviewContent />, {
    wrapper: createWrapper(createQueryClient()),
  });
  return {
    user: userEvent.setup(),
    resizeTo: (next: 'mobile' | 'tablet') => {
      mockIsTablet = next === 'tablet';
      view.rerender(<ScheduleOverviewContent />);
    },
  };
}

const eventTitle = () => screen.getByPlaceholderText(/중간고사 기간/);
const sessionTitle = () => screen.getByPlaceholderText(/정기 ?모임/);

async function openCreate(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getAllByRole('button', { name })[0]);
}

describe('생성·수정 중 폭 전환', () => {
  let postCount = 0;
  let finishSaving = () => {};

  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  beforeEach(() => {
    postCount = 0;
    const saving = new Promise<void>((resolve) => {
      finishSaving = resolve;
    });
    server.use(
      http.get(`${API}/schedules`, () =>
        ok({ eventCount: 1, sessionGroupCount: 0, schedules: [EVENT] }),
      ),
      http.get(`${API}/sessions`, () => ok({ thisWeek: [], sessions: [] })),
      http.get(`${API}/schedules/:id`, () =>
        ok({ ...EVENT, content: '', totalAttendees: 0, attendees: [] }),
      ),
      http.post(`${API}/events`, async () => {
        postCount += 1;
        await saving;
        return ok(null);
      }),
    );
  });

  it('일반 일정 생성은 전환을 반복해도 입력값과 닫기 확인을 유지한다', async () => {
    const { user, resizeTo } = renderAt('mobile');
    await openCreate(user, '일정 생성');
    await user.type(eventTitle(), '새 일정');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    resizeTo('tablet');
    expect(
      within(await screen.findByRole('dialog')).getByPlaceholderText(/중간고사 기간/),
    ).toHaveValue('새 일정');
    await user.type(eventTitle(), ' 수정');

    resizeTo('mobile');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(eventTitle()).toHaveValue('새 일정 수정');

    const page = screen.getByRole('region', { name: '일반 일정 생성' });
    await user.click(within(page).getByRole('button', { name: '뒤로 가기' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('세션 생성은 기수와 반복 설정도 유지한다', async () => {
    const { user, resizeTo } = renderAt('tablet');
    await user.click(screen.getByRole('button', { name: /^세션/ }));
    await openCreate(user, '세션 생성');
    await screen.findByRole('dialog');
    await user.type(sessionTitle(), '새 세션');
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '8기' }));
    await user.click(screen.getByRole('button', { name: '반복 설정 안 함' }));
    await user.click(await screen.findByRole('menuitem', { name: /매주/ }));

    resizeTo('mobile');

    const page = screen.getByRole('region', { name: '세션 생성' });
    expect(sessionTitle()).toHaveValue('새 세션');
    expect(within(page).getByRole('button', { name: /8기/ })).toBeInTheDocument();
    expect(within(page).getByRole('button', { name: /매주/ })).toBeInTheDocument();
  });

  it('일반 일정 수정은 입력값과 닫기 확인을 유지한다', async () => {
    const { user, resizeTo } = renderAt('mobile');
    const card = await screen.findByRole('article');
    await user.click(within(card).getByRole('button', { name: '수정' }));
    await user.type(await screen.findByPlaceholderText(/중간고사 기간/), ' 변경');

    resizeTo('tablet');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByPlaceholderText(/중간고사 기간/)).toHaveValue('팀 회의 변경');
    await user.click(screen.getByRole('button', { name: '취소' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('세션 수정은 입력값과 닫기 확인을 유지한다', async () => {
    const session = { ...EVENT, id: 2, type: 'SESSION', title: '정기 세션' };
    server.use(
      http.get(`${API}/sessions`, () =>
        ok({
          thisWeek: [],
          sessions: [
            {
              groupId: null,
              title: session.title,
              recurrenceType: null,
              recurrenceDescription: null,
              startDate: '2026-06-01',
              endDate: null,
              completedCount: 0,
              totalCount: 1,
              status: 'SCHEDULED',
              sessions: [{ ...session, status: 'SCHEDULED' }],
            },
          ],
        }),
      ),
      http.get(`${API}/schedules/:id`, () =>
        ok({ ...session, content: '', totalAttendees: 0, attendees: [] }),
      ),
    );
    const { user, resizeTo } = renderAt('mobile');
    await user.click(screen.getByRole('tab', { name: /세션/ }));
    await user.click(await screen.findByRole('button', { name: '정기 세션 수정' }));
    await user.type(await screen.findByPlaceholderText(/정기 ?모임/), ' 변경');

    resizeTo('tablet');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('정기 세션 변경')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '세션 수정' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '취소' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('저장 중에는 전환을 미뤄 한 번만 저장하고, 성공하면 닫는다', async () => {
    const { user, resizeTo } = renderAt('mobile');
    await openCreate(user, '일정 생성');
    await user.type(eventTitle(), '새 일정');
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '8기' }));
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(postCount).toBe(1));

    resizeTo('tablet');
    expect(screen.getByRole('region', { name: '일반 일정 생성' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();

    finishSaving();
    await waitFor(() =>
      expect(screen.queryByPlaceholderText(/중간고사 기간/)).not.toBeInTheDocument(),
    );
    expect(postCount).toBe(1);
  });

  it('닫았다가 다시 열면 이전 입력값이 남지 않는다', async () => {
    const { user, resizeTo } = renderAt('mobile');
    await openCreate(user, '일정 생성');
    await user.type(eventTitle(), '새 일정');
    resizeTo('tablet');
    await user.click(await screen.findByRole('button', { name: '취소' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getAllByRole('button').at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await openCreate(user, '일정 생성');

    expect(eventTitle()).toHaveValue('');
  });
});
