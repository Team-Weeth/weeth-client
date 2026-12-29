import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScheduleOverviewContent } from '@/components/admin/schedule/general/ScheduleOverviewContent';
import { createEmptyScheduleForm } from '@/utils/admin/scheduleFormUtils';
import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import { getDraftKey, saveDraft } from '@/lib/draft/sessionDraft';
import { useUserStore } from '@/stores/useUserStore';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSessionGroup } from '@/types/admin/session';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
// PC(태블릿 이상) 화면 대상 테스트라 수정은 모달로 연다. jsdom에는 matchMedia가 없다.
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => true }));
// 모바일 트리는 MobileScheduleOverview.test.tsx에서 따로 검증한다. jsdom은 CSS로 숨긴 트리도 렌더링한다.
jest.mock('@/components/admin/schedule/general/MobileScheduleOverview', () => ({
  MobileScheduleOverview: () => null,
}));

const mockSetSelectedCardinalId = jest.fn();
const mockDeleteSchedule = jest.fn();
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  ...jest.requireActual('@/hooks/queries/admin/useAdminScheduleQueries'),
  useAdminMonthlySchedules: jest.fn(),
  useAdminMonthlySessionList: jest.fn(),
  useDeleteSchedule: () => ({ mutate: mockDeleteSchedule }),
}));

const mockSelectCardinalNumber = jest.fn();
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    selectCardinalNumber: mockSelectCardinalNumber,
    currentCardinalNumber: 8,
    cardinals: [
      { id: 1, cardinalNumber: 7 },
      { id: 2, cardinalNumber: 8 },
    ],
    selectedCardinalId: 1,
    setSelectedCardinalId: mockSetSelectedCardinalId,
    activeCardinal: { id: 1, cardinalNumber: 7 },
    latestCardinal: { id: 2, cardinalNumber: 8 },
  }),
}));

jest.mock('@/hooks/useMonthNavigator', () => ({
  useMonthNavigator: () => ({
    year: 2026,
    month: 6,
    prev: jest.fn(),
    next: jest.fn(),
    goToToday: jest.fn(),
  }),
}));

jest.mock('@/hooks/admin/useSessionMutations', () => ({
  useSessionMutations: () => ({
    forceConfirmDialog: null,
  }),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const scheduleQueries = require('@/hooks/queries/admin/useAdminScheduleQueries');

function createSchedule(overrides: Partial<Schedule> = {}): Schedule {
  return {
    id: 1,
    title: '팀 회의',
    type: 'EVENT',
    start: '2026-06-01T10:00:00',
    end: '2026-06-01T12:00:00',
    location: '회의실 A',
    cardinal: 7,
    ...overrides,
  };
}

function createSessionGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: 1,
    title: '정기 세션',
    recurrenceType: 'WEEKLY',
    recurrenceDescription: '매주 목요일',
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    completedCount: 2,
    totalCount: 4,
    status: 'OPEN',
    sessions: [
      {
        id: 10,
        cardinal: 7,
        title: '1회차',
        start: '2026-06-05T19:00:00',
        end: '2026-06-05T21:00:00',
        status: 'COMPLETED',
      },
    ],
    ...overrides,
  };
}

function setupMocks(options?: {
  schedules?: Schedule[];
  sessionGroups?: AdminSessionGroup[];
  counts?: { eventCount: number; sessionGroupCount: number };
  isEventLoading?: boolean;
  isSessionLoading?: boolean;
}) {
  const {
    schedules = [],
    sessionGroups = [],
    counts,
    isEventLoading = false,
    isSessionLoading = false,
  } = options ?? {};

  scheduleQueries.useAdminMonthlySchedules.mockReturnValue({
    data: {
      eventCount: counts?.eventCount ?? schedules.filter((s) => s.type === 'EVENT').length,
      sessionGroupCount: counts?.sessionGroupCount ?? sessionGroups.length,
      schedules,
    },
    isLoading: isEventLoading,
  });
  scheduleQueries.useAdminMonthlySessionList.mockReturnValue({
    data: { thisWeek: [], sessions: sessionGroups },
    isLoading: isSessionLoading,
  });
}

function renderContent() {
  return render(<ScheduleOverviewContent />, { wrapper: createWrapper(createQueryClient()) });
}

// jsdom에는 ResizeObserver가 없다. 탭 칩 위치를 다시 재는 용도라 동작 없는 대역으로 충분하다.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  global.ResizeObserver = NoopResizeObserver as unknown as typeof ResizeObserver;
});

describe('ScheduleOverviewContent (integration)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('일정 조회 중에는 탭에 개수를 표시하지 않는다', () => {
    setupMocks({ isEventLoading: true });
    renderContent();

    expect(screen.getByRole('button', { name: '일반 일정' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '세션' })).toBeInTheDocument();
  });

  it('적용된 기수로 조회하고, 다른 기수나 전체로 바꿀 수 있다', async () => {
    const user = userEvent.setup();
    setupMocks();
    renderContent();

    expect(scheduleQueries.useAdminMonthlySchedules).toHaveBeenCalledWith(2026, 6, 7);
    expect(scheduleQueries.useAdminMonthlySessionList).toHaveBeenCalledWith(2026, 6, 7);

    const trigger = screen.getByRole('button', { name: '7기' });
    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: '8기' }));
    expect(mockSetSelectedCardinalId).toHaveBeenLastCalledWith(2);

    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: '전체' }));
    expect(mockSetSelectedCardinalId).toHaveBeenLastCalledWith(null);
  });

  it('기본 렌더링 시 일반 일정 탭이 활성화된다', () => {
    setupMocks({
      schedules: [createSchedule()],
    });

    renderContent();

    // 필터 칩 버튼 존재 확인
    expect(screen.getByRole('button', { name: /일반 일정/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /세션/ })).toBeInTheDocument();
    // 일정 목록 항목 확인
    expect(screen.getByText('팀 회의')).toBeInTheDocument();
  });

  it('세션 탭 클릭 시 세션 목록이 표시된다', async () => {
    const user = userEvent.setup();
    setupMocks({
      schedules: [createSchedule()],
      sessionGroups: [createSessionGroup()],
    });

    renderContent();

    await user.click(screen.getByText(/세션/));

    expect(screen.getByText('정기 세션')).toBeInTheDocument();
  });

  it('세션 탭에서 안내 배너가 표시된다', async () => {
    const user = userEvent.setup();
    setupMocks({ sessionGroups: [createSessionGroup()] });

    renderContent();

    await user.click(screen.getByText(/세션/));

    expect(screen.getByText(/출석을 진행할 동아리의 공식적인 모임/)).toBeInTheDocument();
  });

  it('검색어를 입력하면 일정이 필터링된다', async () => {
    const user = userEvent.setup();
    setupMocks({
      schedules: [
        createSchedule({ id: 1, title: '팀 회의' }),
        createSchedule({ id: 2, title: '워크샵', location: '강남' }),
      ],
    });

    renderContent();

    const searchInput = screen.getByPlaceholderText('검색어를 입력하세요');
    await user.type(searchInput, '워크샵');

    expect(screen.getByText('워크샵')).toBeInTheDocument();
    expect(screen.queryByText('팀 회의')).not.toBeInTheDocument();
  });

  it('위치로도 검색이 가능하다', async () => {
    const user = userEvent.setup();
    setupMocks({
      schedules: [
        createSchedule({ id: 1, title: '회의', location: '강남 센터' }),
        createSchedule({ id: 2, title: '세미나', location: '판교' }),
      ],
    });

    renderContent();

    const searchInput = screen.getByPlaceholderText('검색어를 입력하세요');
    await user.type(searchInput, '강남');

    expect(screen.getByText('회의')).toBeInTheDocument();
    expect(screen.queryByText('세미나')).not.toBeInTheDocument();
  });

  it('일반 일정 탭에서 생성 버튼 텍스트가 "일정 생성"이다', () => {
    setupMocks();

    renderContent();

    expect(screen.getByRole('button', { name: /일정 생성/ })).toBeInTheDocument();
  });

  it('세션 탭에서 생성 버튼 텍스트가 "세션 생성"이다', async () => {
    const user = userEvent.setup();
    setupMocks();

    renderContent();

    await user.click(screen.getByText(/세션/));

    expect(screen.getByRole('button', { name: /세션 생성/ })).toBeInTheDocument();
  });

  it('1일 00:00에 끝난 전달 일정은 목록과 개수에서 제외한다', () => {
    setupMocks({
      schedules: [
        createSchedule({
          id: 1,
          title: '5월 행사',
          start: '2026-05-30T10:00:00',
          end: '2026-06-01T00:00:00',
        }),
        createSchedule({ id: 2, title: '6월 행사' }),
      ],
    });
    renderContent();

    expect(screen.queryByText('5월 행사')).not.toBeInTheDocument();
    expect(screen.getByText('6월 행사')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '일반 일정 1' })).toBeInTheDocument();
  });

  it('필터 칩 개수는 서버 응답의 eventCount·sessionGroupCount를 표시한다', () => {
    setupMocks({
      schedules: [createSchedule({ id: 1 }), createSchedule({ id: 2 })],
      sessionGroups: [createSessionGroup()],
      counts: { eventCount: 5, sessionGroupCount: 3 },
    });

    renderContent();

    expect(screen.getByText(/일반 일정 5/)).toBeInTheDocument();
    expect(screen.getByText(/세션 3/)).toBeInTheDocument();
  });
});

describe('입력 중이던 일정 생성 복원', () => {
  afterEach(() => sessionStorage.clear());

  it('작성하던 기수를 다시 선택해 다른 기수에 저장되지 않게 한다', () => {
    useUserStore.setState({ id: 1 });
    saveDraft(getDraftKey('target:schedule-form'), {
      kind: 'create',
      type: 'EVENT',
      cardinalNumber: 7,
    });
    saveDraft(getDraftKey(`form:${getScheduleDraftForm('EVENT')}`), {
      form: { ...createEmptyScheduleForm(), title: '쓰던 일정' },
      selectedCardinal: null,
    });

    render(<ScheduleOverviewContent />, { wrapper: createWrapper(createQueryClient()) });

    expect(mockSelectCardinalNumber).toHaveBeenCalledWith(7);
  });
});
