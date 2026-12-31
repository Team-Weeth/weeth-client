import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { useScheduleFormDraftState } from '@/hooks/admin/useScheduleFormDraft';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSessionGroup } from '@/types/admin/session';

let mockIsTablet = false;

const mockSchedule: Schedule = {
  id: 1,
  title: '팀 회의',
  type: 'EVENT',
  start: '2026-06-01T10:00:00',
  end: '2026-06-01T12:00:00',
  location: '회의실 A',
  cardinal: 7,
};

const mockSessionGroup: AdminSessionGroup = {
  groupId: 1,
  title: '정기 세션',
  recurrenceType: 'WEEKLY',
  recurrenceDescription: '매주 금요일 19시',
  startDate: '2026-06-05',
  endDate: '2026-06-30',
  completedCount: 0,
  totalCount: 1,
  status: 'SCHEDULED',
  sessions: [
    {
      id: 10,
      cardinal: 7,
      title: '1회차',
      start: '2026-06-05T19:00:00',
      end: '2026-06-05T21:00:00',
      status: 'SCHEDULED',
    },
  ],
};

/** 실제 폼처럼 입력값을 보관소에 두는 편집기 대역. 전환 뒤 유지 여부 확인용 */
function MockEditor({ name, onClose }: { name: string; onClose: () => void }) {
  const [draft, setDraft] = useScheduleFormDraftState('draft', () => '');
  return (
    <section aria-label={name}>
      <input aria-label="초안" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button type="button" onClick={onClose}>
        닫기
      </button>
    </section>
  );
}

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
// 픽스처 일정과 같은 달
jest.mock('@/hooks/useMonthNavigator', () => ({
  useMonthNavigator: () => ({ year: 2026, month: 6, prev: jest.fn(), next: jest.fn() }),
}));
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => mockIsTablet }));
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({ cardinals: [] }),
}));
jest.mock('@/hooks/admin/useSessionMutations', () => ({
  useSessionMutations: () => ({ forceConfirmDialog: null }),
}));
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useAdminMonthlySchedules: () => ({
    data: { eventCount: 1, sessionGroupCount: 1, schedules: [mockSchedule] },
    isLoading: false,
  }),
  useAdminMonthlySessionList: () => ({ data: { sessions: [mockSessionGroup] }, isLoading: false }),
  useDeleteSchedule: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/components/admin/schedule/modal/CreateScheduleModal', () => ({
  CreateScheduleModal: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (open ? <MockEditor name="생성 모달" onClose={() => onOpenChange(false)} /> : null),
}));
jest.mock('@/components/admin/schedule/general/MobileScheduleCreatePage', () => ({
  MobileScheduleCreatePage: ({ type, onClose }: { type: string; onClose: () => void }) => (
    <MockEditor name={`생성 페이지 ${type}`} onClose={onClose} />
  ),
}));
jest.mock('@/components/admin/schedule/general/MobileScheduleEditPage', () => ({
  MobileScheduleEditPage: ({ onClose }: { onClose: () => void }) => (
    <MockEditor name="일정 수정 페이지" onClose={onClose} />
  ),
}));
jest.mock('@/components/admin/schedule/general/MobileSessionEditPage', () => ({
  MobileSessionEditPage: ({ onClose }: { onClose: () => void }) => (
    <MockEditor name="세션 수정 페이지" onClose={onClose} />
  ),
}));
jest.mock('@/components/admin/schedule/modal/EditScheduleModal', () => ({
  EditScheduleModal: ({ onOpenChange }: { onOpenChange: (open: boolean) => void }) => (
    <MockEditor name="일정 수정 모달" onClose={() => onOpenChange(false)} />
  ),
}));
jest.mock('@/components/admin/schedule/modal/EditSessionModal', () => ({
  EditSessionModal: ({ onOpenChange }: { onOpenChange: (open: boolean) => void }) => (
    <MockEditor name="세션 수정 모달" onClose={() => onOpenChange(false)} />
  ),
}));

function renderAt(width: 'mobile' | 'tablet') {
  mockIsTablet = width === 'tablet';
  const view = render(<ScheduleOverviewContent />, {
    wrapper: createWrapper(createQueryClient()),
  });
  return {
    resizeTo: (next: 'mobile' | 'tablet') => {
      mockIsTablet = next === 'tablet';
      view.rerender(<ScheduleOverviewContent />);
    },
  };
}

// jsdom은 CSS로 숨긴 트리도 렌더링하므로 모바일·PC 목록의 수정 버튼을 구조로 구분
const mobileScheduleEditButton = () =>
  within(screen.getByRole('article')).getByRole('button', { name: '수정' });
const tabletScheduleEditButton = () =>
  screen
    .getAllByRole('button', { name: '수정' })
    .find((button) => button.closest('article') === null) as HTMLElement;

describe('ScheduleOverviewContent 생성·수정 방식 전환', () => {
  beforeAll(() => {
    // jsdom에 ResizeObserver 없음. 탭 칩 위치 측정용이라 동작 없는 대역으로 충분
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  it('일정 수정 중 폭이 넓어지면 입력값을 유지한 채 모달로 바뀐다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('mobile');

    await user.click(mobileScheduleEditButton());
    await user.type(screen.getByRole('textbox', { name: '초안' }), '바뀐 제목');
    resizeTo('tablet');

    expect(await screen.findByRole('region', { name: '일정 수정 모달' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '초안' })).toHaveValue('바뀐 제목');
    expect(screen.queryByRole('region', { name: '일정 수정 페이지' })).not.toBeInTheDocument();
  });

  it('세션 수정 중 폭이 넓어지면 입력값을 유지한 채 모달로 바뀐다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('mobile');

    await user.click(screen.getByRole('tab', { name: /세션/ }));
    await user.click(screen.getByRole('button', { name: '정기 세션 수정' }));
    await user.type(screen.getByRole('textbox', { name: '초안' }), '바뀐 제목');
    resizeTo('tablet');

    expect(await screen.findByRole('region', { name: '세션 수정 모달' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '초안' })).toHaveValue('바뀐 제목');
    expect(screen.queryByRole('region', { name: '세션 수정 페이지' })).not.toBeInTheDocument();
  });

  it('수정 중 폭이 좁아지면 입력값을 유지한 채 페이지로 바뀐다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('tablet');

    await user.click(tabletScheduleEditButton());
    await screen.findByRole('region', { name: '일정 수정 모달' });
    await user.type(screen.getByRole('textbox', { name: '초안' }), '바뀐 제목');
    resizeTo('mobile');

    expect(screen.getByRole('region', { name: '일정 수정 페이지' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '초안' })).toHaveValue('바뀐 제목');
    expect(screen.queryByRole('region', { name: '일정 수정 모달' })).not.toBeInTheDocument();
  });

  it('모바일 생성은 페이지로 열리고, 폭이 넓어지면 입력값을 유지한 채 모달로 바뀐다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('mobile');

    await user.click(screen.getByRole('tab', { name: /세션/ }));
    await user.click(screen.getAllByRole('button', { name: '세션 생성' })[0]);
    await user.type(screen.getByRole('textbox', { name: '초안' }), '새 세션');
    resizeTo('tablet');

    expect(await screen.findByRole('region', { name: '생성 모달' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '초안' })).toHaveValue('새 세션');
    expect(screen.queryByRole('region', { name: /생성 페이지/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('region', { name: '생성 모달' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /세션/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('태블릿 이상 생성은 모달로 열리고, 폭이 좁아지면 페이지로 바뀐다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('tablet');

    await user.click(screen.getAllByRole('button', { name: '일정 생성' })[0]);
    expect(await screen.findByRole('region', { name: '생성 모달' })).toBeInTheDocument();
    resizeTo('mobile');

    expect(screen.getByRole('region', { name: '생성 페이지 EVENT' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '생성 모달' })).not.toBeInTheDocument();
  });

  it('폭이 바뀐 뒤 닫으면 다음 수정은 바뀐 폭의 방식으로 연다', async () => {
    const user = userEvent.setup();
    const { resizeTo } = renderAt('mobile');

    await user.click(mobileScheduleEditButton());
    resizeTo('tablet');
    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('region', { name: /일정 수정/ })).not.toBeInTheDocument();

    await user.click(tabletScheduleEditButton());

    expect(await screen.findByRole('region', { name: '일정 수정 모달' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '일정 수정 페이지' })).not.toBeInTheDocument();
  });
});
