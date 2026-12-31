import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MobileScheduleOverview,
  type MobileScheduleOverviewProps,
} from '@/components/admin/schedule/general/MobileScheduleOverview';
import { useCollapsedSessionGroups } from '@/hooks/admin/useCollapsedSessionGroups';
import type { Cardinal } from '@/types/admin/cardinal';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSessionGroup } from '@/types/admin/session';

const mockBack = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

// 수정 페이지는 각자의 테스트에서 검증한다. 여기서는 어떤 페이지를 어떤 값으로 띄우는지만 본다.
jest.mock('@/components/admin/schedule/general/MobileScheduleEditPage', () => ({
  MobileScheduleEditPage: ({
    schedule,
    onClose,
  }: {
    schedule: { title: string };
    onClose: () => void;
  }) => (
    <section aria-label="일반 일정 수정">
      {schedule.title}
      <button type="button" onClick={onClose}>
        닫기
      </button>
    </section>
  ),
}));
jest.mock('@/components/admin/schedule/general/MobileSessionEditPage', () => ({
  MobileSessionEditPage: (props: Record<string, unknown>) => (
    <section aria-label="세션 수정">{JSON.stringify(props)}</section>
  ),
}));

function createCardinal(id: number, cardinalNumber: number): Cardinal {
  return { id, cardinalNumber } as Cardinal;
}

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
    // 실제 서버 응답처럼 시각이 들어 있다. 카드는 이 문구를 쓰지 않아 시간이 한 번만 보여야 한다.
    recurrenceDescription: '매주 목요일 19시',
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
      {
        id: 11,
        cardinal: 7,
        title: '2회차',
        start: '2026-06-12T19:00:00',
        end: '2026-06-12T21:00:00',
        status: 'COMPLETED',
      },
    ],
    ...overrides,
  };
}

/** 접힘 상태를 가진 화면 대역 */
function StatefulOverview(props: MobileScheduleOverviewProps) {
  const { collapsedGroups, toggleGroup } = useCollapsedSessionGroups();
  return (
    <MobileScheduleOverview
      {...props}
      collapsedGroups={collapsedGroups}
      onToggleGroup={toggleGroup}
    />
  );
}

function renderMobile(overrides: Partial<MobileScheduleOverviewProps> = {}) {
  const props: MobileScheduleOverviewProps = {
    year: 2026,
    month: 6,
    onPrevMonth: jest.fn(),
    onNextMonth: jest.fn(),
    cardinals: [createCardinal(1, 7), createCardinal(2, 8)],
    activeCardinal: createCardinal(1, 7),
    onCardinalSelect: jest.fn(),
    onCardinalSelectAll: jest.fn(),
    activeFilter: 'EVENT',
    onFilterChange: jest.fn(),
    chipCounts: { EVENT: 1, SESSION: 1 },
    searchValue: '',
    onSearchValueChange: jest.fn(),
    schedules: [createSchedule()],
    isEventLoading: false,
    isEventError: false,
    onRetryEvents: jest.fn(),
    sessionGroups: [createSessionGroup()],
    isSessionLoading: false,
    isSessionError: false,
    onRetrySessions: jest.fn(),
    collapsedGroups: new Set(),
    onToggleGroup: jest.fn(),
    onEditSchedule: jest.fn(),
    onDeleteSchedule: jest.fn(),
    onEditGroup: jest.fn(),
    onEditSession: jest.fn(),
    onCreate: jest.fn(),
    editSchedule: null,
    editSession: null,
    onCloseEdit: jest.fn(),
    ...overrides,
  };
  const { rerender } = render(<StatefulOverview {...props} />);
  return Object.assign(props, {
    rerender: (next: Partial<MobileScheduleOverviewProps>) =>
      rerender(<StatefulOverview {...props} {...next} />),
  });
}

describe('MobileScheduleOverview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('일반 일정 조회 중에는 스켈레톤을 표시하고 탭 개수와 빈 상태를 숨긴다', () => {
    renderMobile({ isEventLoading: true, schedules: [], chipCounts: { EVENT: 0, SESSION: 0 } });

    expect(screen.getByRole('status', { name: '일정을 불러오는 중' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '일반 일정' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '세션' })).toBeInTheDocument();
    expect(screen.queryByText('아직 등록된 일정이 없어요')).not.toBeInTheDocument();
  });

  it('세션 조회 중에는 카드 목록 자리에 스켈레톤을 표시한다', () => {
    renderMobile({ activeFilter: 'SESSION', isSessionLoading: true, sessionGroups: [] });

    expect(screen.getByRole('status', { name: '세션을 불러오는 중' })).toBeInTheDocument();
    expect(screen.queryByText('아직 등록된 세션이 없어요')).not.toBeInTheDocument();
  });

  it('적용된 기수를 보여주고 다른 기수나 전체로 바꿀 수 있다', async () => {
    const user = userEvent.setup();
    const props = renderMobile();

    const trigger = screen.getByRole('button', { name: '기수 선택' });
    expect(trigger).toHaveTextContent('7기');

    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: '8기' }));
    expect(props.onCardinalSelect).toHaveBeenCalledWith(2);

    await user.click(trigger);
    await user.click(await screen.findByRole('menuitem', { name: '전체' }));
    expect(props.onCardinalSelectAll).toHaveBeenCalledTimes(1);
  });

  it('검색을 취소하면 기수 선택이 다시 보인다', async () => {
    const user = userEvent.setup();
    renderMobile();

    await user.click(screen.getByRole('button', { name: '검색' }));
    expect(screen.queryByRole('button', { name: '기수 선택' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '취소' }));
    expect(screen.getByRole('button', { name: '기수 선택' })).toHaveTextContent('7기');
  });

  it('제목과 유형 탭, 일반 일정 목록을 보여준다', () => {
    renderMobile();

    expect(screen.getByRole('heading', { name: '일정 모아보기' })).toBeInTheDocument();
    expect(screen.getByText('26년 6월')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '일반 일정 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: '팀 회의' })).toBeInTheDocument();
  });

  it('이미 선택된 유형 탭을 다시 누르면 알리지 않는다', async () => {
    const user = userEvent.setup();
    const props = renderMobile();

    await user.click(screen.getByRole('tab', { name: '일반 일정 1' }));

    expect(props.onFilterChange).not.toHaveBeenCalled();
  });

  it('유형 탭을 누르면 선택한 유형을 알린다', async () => {
    const user = userEvent.setup();
    const props = renderMobile();

    await user.click(screen.getByRole('tab', { name: '세션 1' }));

    expect(props.onFilterChange).toHaveBeenCalledWith('SESSION');
  });

  it('일정의 수정 버튼은 해당 일정을 넘긴다', async () => {
    const user = userEvent.setup();
    const schedule = createSchedule();
    const props = renderMobile({ schedules: [schedule] });

    await user.click(screen.getByRole('button', { name: '수정' }));

    expect(props.onEditSchedule).toHaveBeenCalledWith(schedule);
  });

  it('월 이동으로 목록만 바뀌어도 새로 나타난 반복 그룹은 펼쳐져 있다', () => {
    const { rerender } = renderMobile({ activeFilter: 'SESSION', sessionGroups: [] });

    rerender({ sessionGroups: [createSessionGroup()] });

    expect(screen.getByRole('button', { name: '회차 접기' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('일정이 없으면 빈 상태 문구를 보여준다', () => {
    renderMobile({ schedules: [] });

    expect(screen.getByText('아직 등록된 일정이 없어요')).toBeInTheDocument();
  });

  it('검색 아이콘을 누르면 검색 입력이 열리고, 취소하면 검색어를 비운다', async () => {
    const user = userEvent.setup();
    const props = renderMobile();

    await user.click(screen.getByRole('button', { name: '검색' }));
    expect(screen.getByRole('textbox', { name: '일정 검색' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: '취소' }));
    expect(props.onSearchValueChange).toHaveBeenCalledWith('');
    expect(screen.getByRole('heading', { name: '일정 모아보기' })).toBeInTheDocument();
  });

  it('뒤로 가기 버튼은 이전 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    renderMobile();

    await user.click(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(mockBack).toHaveBeenCalled();
  });

  it.each([
    ['EVENT', '일정 생성'],
    ['SESSION', '세션 생성'],
  ] as const)('%s 탭의 하단 버튼은 %s를 연다', async (filter, label) => {
    const user = userEvent.setup();
    const props = renderMobile({ activeFilter: filter });

    await user.click(screen.getByRole('button', { name: label }));

    expect(props.onCreate).toHaveBeenCalledWith(filter);
  });

  it('일정 표를 스크롤하면 포커스 없이 검색 바를 펼친다', () => {
    renderMobile();
    const scroller = screen.getByTestId('event-list-scroller');

    // userEvent는 스크롤을 지원하지 않아 scroll 이벤트를 직접 보낸다.
    scroller.scrollTop = 40;
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });

    const input = screen.getByRole('textbox', { name: '일정 검색' });
    expect(input).toBeInTheDocument();
    expect(input).not.toHaveFocus();
  });

  describe('수정 페이지 전환', () => {
    it('수정할 일반 일정이 있으면 목록 대신 수정 페이지를 보여주고, 닫으면 알린다', async () => {
      const user = userEvent.setup();
      const props = renderMobile({ editSchedule: createSchedule({ title: '중간고사 기간' }) });

      const page = screen.getByRole('region', { name: '일반 일정 수정' });
      expect(page).toHaveTextContent('중간고사 기간');
      expect(screen.queryByRole('tablist', { name: '일정 유형' })).not.toBeInTheDocument();

      await user.click(within(page).getByRole('button', { name: '닫기' }));
      expect(props.onCloseEdit).toHaveBeenCalled();
    });

    it('수정 페이지에서 돌아와도 접어 둔 회차 상태가 유지된다', async () => {
      const user = userEvent.setup();
      const props = renderMobile({ activeFilter: 'SESSION' });
      await user.click(screen.getByRole('button', { name: '회차 접기' }));

      props.rerender({ editSession: { target: props.sessionGroups[0] } });
      expect(screen.getByRole('region', { name: '세션 수정' })).toBeInTheDocument();
      props.rerender({ editSession: null });

      expect(screen.getByRole('button', { name: '회차 펼치기' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('반복 세션 그룹을 수정하면 첫 회차와 반복 유형으로 세션 수정 페이지를 띄운다', () => {
      const group = createSessionGroup();
      renderMobile({ editSession: { target: group } });

      const page = screen.getByRole('region', { name: '세션 수정' });
      expect(JSON.parse(page.textContent ?? '{}')).toMatchObject({
        sessionId: 10,
        isRecurring: true,
        isChildOfRecurringGroup: false,
        groupId: 1,
        recurrenceType: 'WEEKLY',
        canChangeRecurrenceType: true,
      });
    });

    it('반복 그룹의 회차를 수정하면 자식 회차로 표시한다', () => {
      const group = createSessionGroup();
      renderMobile({ editSession: { target: group.sessions[1], parentGroup: group } });

      expect(
        JSON.parse(screen.getByRole('region', { name: '세션 수정' }).textContent ?? '{}'),
      ).toMatchObject({ sessionId: 11, isRecurring: true, isChildOfRecurringGroup: true });
    });
  });

  describe('세션 탭', () => {
    it('안내 배너와 반복 세션 카드를 회차가 펼쳐진 상태로 보여준다', () => {
      renderMobile({ activeFilter: 'SESSION' });

      expect(screen.getByText(/세션은 출석을 진행할 동아리의 공식 모임입니다/)).toBeInTheDocument();
      const card = screen.getByRole('article');
      expect(within(card).getByRole('heading', { name: '정기 세션' })).toBeInTheDocument();
      // 첫 회차 2026-06-05(금) 기준. 서버 설명('매주 목요일')은 쓰지 않는다.
      expect(within(card).getByText('매주 금 · 19:00 - 21:00')).toBeInTheDocument();
      expect(within(card).getByText('2 / 4회')).toBeInTheDocument();
      expect(within(card).getByRole('button', { name: '회차 접기' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      expect(within(card).getByText('1회차')).toBeInTheDocument();
    });

    it('서버 반복 설명에 시각이 있어도 카드에는 시간이 한 번만 보인다', () => {
      renderMobile({ activeFilter: 'SESSION' });

      const card = screen.getByRole('article');
      expect(within(card).getByText('매주 금 · 19:00 - 21:00')).toBeInTheDocument();
      expect(within(card).queryByText(/19시/)).not.toBeInTheDocument();
    });

    it('반복 그룹 id와 단일 세션 id가 같아도 카드를 모두 보여준다', () => {
      const group = createSessionGroup();
      const single = createSessionGroup({
        groupId: null,
        title: '단일 세션',
        recurrenceType: 'NONE',
        recurrenceDescription: null,
        sessions: [{ ...group.sessions[0], id: group.groupId as number, title: '단일 세션' }],
      });
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      renderMobile({ activeFilter: 'SESSION', sessionGroups: [group, single] });

      expect(screen.getAllByRole('article')).toHaveLength(2);
      const duplicateKeyWarnings = consoleError.mock.calls.filter((args) =>
        args.some((arg) => String(arg).includes('same key')),
      );
      expect(duplicateKeyWarnings).toHaveLength(0);
      consoleError.mockRestore();
    });

    it('회차 접기를 누르면 회차 목록을 숨긴다', async () => {
      const user = userEvent.setup();
      renderMobile({ activeFilter: 'SESSION' });

      await user.click(screen.getByRole('button', { name: '회차 접기' }));

      // 닫힘 애니메이션을 위해 회차 목록은 DOM에 남고, inert로 포커스·스크린리더에서 빠진다.
      expect(screen.getByText('1회차').closest('[inert]')).not.toBeNull();
      expect(screen.getByRole('button', { name: '회차 펼치기' })).toBeInTheDocument();
    });

    it('세션과 회차의 수정 버튼은 각각의 대상을 넘긴다', async () => {
      const user = userEvent.setup();
      const group = createSessionGroup();
      const props = renderMobile({ activeFilter: 'SESSION', sessionGroups: [group] });

      await user.click(screen.getByRole('button', { name: '정기 세션 수정' }));
      await user.click(screen.getByRole('button', { name: '1회차 수정' }));

      expect(props.onEditGroup).toHaveBeenCalledWith(group);
      expect(props.onEditSession).toHaveBeenCalledWith(group.sessions[0]);
    });

    it('단일 세션은 단일로 표시하고 해당 세션의 출석 관리 링크를 보여준다', () => {
      renderMobile({
        activeFilter: 'SESSION',
        sessionGroups: [
          createSessionGroup({
            groupId: null,
            title: '단일 세션',
            recurrenceType: 'NONE',
            status: 'COMPLETED',
            sessions: [createSessionGroup().sessions[0]],
          }),
        ],
      });

      expect(screen.getByText('단일')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '출석 관리' })).toHaveAttribute(
        'href',
        `/club-1/admin/attendance?sessionId=${createSessionGroup().sessions[0].id}`,
      );
    });

    it('검색어와 일치하는 세션만 보여준다', () => {
      renderMobile({
        activeFilter: 'SESSION',
        searchValue: '정기',
        sessionGroups: [createSessionGroup(), createSessionGroup({ groupId: 2, title: '특강' })],
      });

      expect(screen.getByText('정기 세션')).toBeInTheDocument();
      expect(screen.queryByText('특강')).not.toBeInTheDocument();
    });
  });

  it.each(['EVENT', 'SESSION'] as const)(
    '%s 탭: 검색 결과가 없으면 검색 전용 문구를 표시한다',
    (tab) => {
      renderMobile({ activeFilter: tab, searchValue: '없는 검색어', schedules: [] });
      expect(screen.getByText('검색 결과가 없어요')).toBeInTheDocument();
    },
  );

  describe('당일 세션의 출석 관리', () => {
    beforeEach(() => jest.useFakeTimers({ now: new Date('2026-06-05T10:00:00+09:00') }));
    afterEach(() => jest.useRealTimers());

    it.each([
      ['당일이면 시작 전에도 표시한다', '2026-06-05', 1],
      ['다음 날부터는 표시하지 않는다', '2026-06-06', 0],
    ])('%s', (_, date, count) => {
      renderMobile({
        activeFilter: 'SESSION',
        sessionGroups: [
          createSessionGroup({
            groupId: null,
            recurrenceType: null,
            startDate: date,
            endDate: null,
            sessions: [
              {
                id: 10,
                cardinal: 7,
                title: '단일',
                start: `${date}T20:00:00`,
                end: `${date}T21:00:00`,
                status: 'OPEN',
              },
            ],
          }),
        ],
      });
      expect(screen.getByText('예정')).toBeInTheDocument();
      expect(screen.queryAllByRole('link', { name: '출석 관리' })).toHaveLength(count);
    });
  });
});
