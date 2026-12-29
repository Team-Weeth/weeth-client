import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createEmptyScheduleForm } from '@/utils/admin/scheduleFormUtils';
import { getScheduleDraftForm } from '@/hooks/admin/useReopenScheduleForm';
import { getDraftKey, saveDraft } from '@/lib/draft/sessionDraft';
import { useUserStore } from '@/stores/useUserStore';
import { server } from '@/mocks/server';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { ScheduleCalendarSection } from '@/components/admin/schedule/general/ScheduleCalendarSection';
import { MobileSessionEditPage } from '@/components/admin/schedule/general/MobileSessionEditPage';
import { EditScheduleModal } from '@/components/admin/schedule/modal/EditScheduleModal';
import { EditSessionModal } from '@/components/admin/schedule/modal/EditSessionModal';
import { useIsTablet } from '@/hooks/useIsTablet';
import { useTourStore } from '@/stores/useTourStore';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import { formatMobileDateHeader, toDateInputValue } from '@/utils/shared/date';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSessionGroup } from '@/types/admin/session';

jest.mock('@/stores', () => ({
  useClubId: () => 'club-1',
  useUserRole: () => 'ADMIN',
}));
jest.mock('@/hooks/useIsMobile', () => ({ useIsMobile: () => false }));
jest.mock('@/stores/useToastStore', () => ({
  ...jest.requireActual('@/stores/useToastStore'),
  toastError: jest.fn(),
  toastSuccess: jest.fn(),
}));
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: jest.fn(() => false) }));

const mockDeleteSchedule = jest.fn();
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  ...jest.requireActual('@/hooks/queries/admin/useAdminScheduleQueries'),
  useAdminCalendarSchedules: jest.fn(),
  useAdminUpcomingSchedules: jest.fn(),
  useDeleteSchedule: () => ({ mutate: mockDeleteSchedule }),
}));

const mockSelectCardinalNumber = jest.fn();
jest.mock('@/hooks/useCardinalSelector', () => ({
  useCardinalSelector: () => ({
    selectCardinalNumber: mockSelectCardinalNumber,
    currentCardinalNumber: 8,
    cardinals: [],
    selectedCardinalId: null,
    setSelectedCardinalId: jest.fn(),
    activeCardinal: undefined,
    latestCardinal: { cardinalNumber: 7 },
  }),
}));

const mockGoToYearMonth = jest.fn();
// 보고 있는 연·월. 기본은 이번 달이고, 다른 달 시나리오에서만 바꾼다.
const mockViewing = { year: 0, month: 0 };
jest.mock('@/hooks/useMonthNavigator', () => ({
  useMonthNavigator: () => ({
    year: mockViewing.year,
    month: mockViewing.month,
    prev: jest.fn(),
    next: jest.fn(),
    goToToday: jest.fn(),
    goToYearMonth: mockGoToYearMonth,
  }),
}));

const mockSubmitDeleteSession = jest.fn();
jest.mock('@/hooks/admin/useSessionMutations', () => ({
  useSessionMutations: () => ({
    submitDeleteSession: mockSubmitDeleteSession,
    forceConfirmDialog: null,
  }),
}));

// 모바일 화면 전환·삭제 흐름만 검증한다. 데스크톱 전용 영역과 생성·수정 모달은 렌더링에서 제외해
// 같은 일정이 모바일·데스크톱에 중복으로 그려지지 않게 한다.
jest.mock('@/components/admin/schedule/general/ScheduleManagementHeader', () => ({
  ScheduleManagementHeader: () => null,
}));
jest.mock('@/components/admin/schedule/general/ScheduleFilterChips', () => ({
  ScheduleFilterChips: () => null,
}));
jest.mock('@/components/admin/schedule/general/ScheduleCalendarSection', () => ({
  ScheduleCalendarSection: jest.fn(() => null),
}));
jest.mock('@/components/admin/schedule/modal/CreateScheduleModal', () => ({
  CreateScheduleModal: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="일정 생성" /> : null,
}));
jest.mock('@/components/admin/schedule/modal/EditScheduleModal', () => ({
  EditScheduleModal: jest.fn(() => null),
}));
jest.mock('@/components/admin/schedule/modal/EditSessionModal', () => ({
  EditSessionModal: jest.fn(() => null),
}));
// 수정 페이지의 폼은 각자의 테스트에서, 전환 중 입력값 유지는 ScheduleFormWidthSwitch에서 검증
jest.mock('@/components/admin/schedule/general/MobileScheduleEditPage', () => ({
  MobileScheduleEditPage: ({ onClose }: { onClose: () => void }) => (
    <section aria-label="일반 일정 수정">
      <button type="button" onClick={onClose}>
        닫기
      </button>
    </section>
  ),
}));
jest.mock('@/components/admin/schedule/general/MobileSessionEditPage', () => ({
  MobileSessionEditPage: jest.fn(({ onClose }: { onClose: () => void }) => (
    <section aria-label="세션 수정">
      <button type="button" onClick={onClose}>
        닫기
      </button>
    </section>
  )),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const scheduleQueries = require('@/hooks/queries/admin/useAdminScheduleQueries');

function todayAt(time: string): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${time}`;
}

function createSchedule(overrides: Partial<Schedule> = {}): Schedule {
  return {
    id: 1,
    title: '팀 회의',
    type: 'EVENT',
    start: todayAt('10:00:00'),
    end: todayAt('12:00:00'),
    location: '회의실 A',
    cardinal: 7,
    ...overrides,
  };
}

function setSchedules(schedules: Schedule[]) {
  scheduleQueries.useAdminCalendarSchedules.mockReturnValue({
    data: {
      eventCount: schedules.filter((s) => s.type === 'EVENT').length,
      sessionGroupCount: schedules.filter((s) => s.type === 'SESSION').length,
      schedules,
    },
    isPending: false,
    isError: false,
  });
}

function setUpcomingSchedules(schedules: Schedule[]) {
  scheduleQueries.useAdminUpcomingSchedules.mockReturnValue({ data: { schedules } });
}

const GROUP_ERROR_MESSAGE = '세션의 반복 정보를 불러오지 못했습니다. 다시 시도해 주세요.';
const SESSION_LIST_URL = '/api/proxy/admin/clubs/:clubId/sessions';

function createGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: 5,
    title: '정기 세션',
    recurrenceType: 'WEEKLY',
    recurrenceDescription: null,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    completedCount: 0,
    totalCount: 1,
    status: 'SCHEDULED',
    sessions: [
      {
        id: 2,
        cardinal: 7,
        title: '정기 세션',
        start: todayAt('10:00:00'),
        end: todayAt('12:00:00'),
        status: 'SCHEDULED',
      },
    ],
    ...overrides,
  };
}

function mockSessionGroups(groups: AdminSessionGroup[]) {
  server.use(
    http.get(SESSION_LIST_URL, () =>
      HttpResponse.json({ code: 200, message: '성공', data: { thisWeek: [], sessions: groups } }),
    ),
  );
}

function renderContent() {
  render(<ScheduleManagementContent />, { wrapper: createWrapper(createQueryClient()) });
  return userEvent.setup();
}

async function openMobileDetail(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(screen.getByRole('button', { name: new RegExp(title) }));
  await screen.findByRole('heading', { name: '일정 상세' });
}

async function openModalDetail(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(screen.getByRole('button', { name: new RegExp(title) }));
  await screen.findByRole('alertdialog');
}

describe('ScheduleManagementContent (integration)', () => {
  beforeEach(() => {
    const now = new Date();
    mockViewing.year = now.getFullYear();
    mockViewing.month = now.getMonth() + 1;
    jest.mocked(useIsTablet).mockReturnValue(false);
    jest.clearAllMocks();
    mockSessionGroups([createGroup({ groupId: null, recurrenceType: null })]);
    setUpcomingSchedules([]);
    setSchedules([
      createSchedule(),
      createSchedule({ id: 2, title: '정기 세션', type: 'SESSION', location: '공학관' }),
    ]);
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', ({ params, request }) =>
        HttpResponse.json({
          code: 200,
          message: '성공',
          data: {
            id: Number(params.id),
            type: new URL(request.url).searchParams.get('type'),
            title: '상세 일정',
            start: todayAt('10:00:00'),
            end: todayAt('12:00:00'),
            totalAttendees: 0,
            attendees: [],
          },
        }),
      ),
    );
  });

  it('오늘 일정 목록과 하단 바를 표시한다', () => {
    renderContent();

    expect(screen.getByRole('heading', { name: '일정 관리' })).toBeInTheDocument();
    expect(screen.getByText(formatMobileDateHeader(toDateInputValue()))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /팀 회의/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '일정 모아보기' })).toBeInTheDocument();
  });

  it('모바일에서 일정 생성 유형을 고르면 모달 대신 생성 페이지를 열고, 뒤로 가면 캘린더로 돌아온다', async () => {
    const user = renderContent();

    await user.click(screen.getByRole('button', { name: '일정 생성' }));
    // jsdom에 포인터 캡처가 없어 바텀시트(vaul) 안 버튼은 키보드로 선택
    (await screen.findByRole('button', { name: '일반 일정' })).focus();
    await user.keyboard('{Enter}');

    const createPage = screen.getByRole('region', { name: '일반 일정 생성' });
    expect(screen.queryByRole('dialog', { name: '일정 생성' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '일정 관리', hidden: true })).not.toBeVisible();

    await user.click(within(createPage).getByRole('button', { name: '뒤로 가기' }));
    expect(createPage).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '일정 관리', hidden: true })).toBeVisible();
  });

  it('생성 페이지를 연 채 폭이 넓어지면 모달로 바뀐다', async () => {
    const { rerender } = render(<ScheduleManagementContent />, {
      wrapper: createWrapper(createQueryClient()),
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '일정 생성' }));
    (await screen.findByRole('button', { name: '일반 일정' })).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('region', { name: '일반 일정 생성' })).toBeInTheDocument();

    jest.mocked(useIsTablet).mockReturnValue(true);
    rerender(<ScheduleManagementContent />);

    expect(screen.queryByRole('region', { name: '일반 일정 생성' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '일정 생성' })).toBeInTheDocument();
  });

  it('모바일 상세 화면이 떠 있는 동안 페이지 투어를 보류하고, 돌아오면 해제한다', async () => {
    const user = renderContent();
    expect(useTourStore.getState().openModals).toHaveLength(0);

    await openMobileDetail(user, '팀 회의');
    expect(useTourStore.getState().openModals).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(useTourStore.getState().openModals).toHaveLength(0);
  });

  it('태블릿 이상에서는 생성 모달을 연다', () => {
    jest.mocked(useIsTablet).mockReturnValue(true);
    renderContent();
    const { onCreateSchedule } = jest.mocked(ScheduleCalendarSection).mock.lastCall![0];

    act(() => onCreateSchedule('SESSION'));

    expect(screen.getByRole('dialog', { name: '일정 생성' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '세션 생성' })).not.toBeInTheDocument();
  });

  it('날짜를 고르지 않고 다른 달을 보면 그 달 1일을 기준으로 목록을 표시한다', () => {
    const now = new Date();
    // 이번 달과 겹치지 않는 다음 달
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    mockViewing.year = next.getFullYear();
    mockViewing.month = next.getMonth() + 1;
    const firstDay = toDateInputValue(next);
    setSchedules([
      createSchedule({
        id: 3,
        title: '월초 행사',
        start: `${firstDay}T10:00:00`,
        end: `${firstDay}T12:00:00`,
      }),
    ]);

    renderContent();

    expect(screen.getByText(formatMobileDateHeader(firstDay))).toBeInTheDocument();
    expect(screen.getByText('일정 1개')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /월초 행사/ })).toBeInTheDocument();
  });

  it('다음 달 날짜를 누르면 그 달로 이동하고 누른 날짜의 목록을 표시한다', async () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextDate = toDateInputValue(next);
    const user = renderContent();

    // 다음 달 패널에도 같은 날짜가 있어 이번 달 패널의 칸(먼저 그려진 쪽)을 선택
    await user.click(screen.getAllByRole('button', { name: nextDate })[0]);

    expect(mockGoToYearMonth).toHaveBeenCalledWith(next.getFullYear(), next.getMonth() + 1);
    expect(screen.getByText(formatMobileDateHeader(nextDate))).toBeInTheDocument();
  });

  describe('다가오는 일정', () => {
    const nextYear = new Date().getFullYear() + 1;
    const upcoming = [1, 2, 3].map((day) =>
      createSchedule({
        id: 10 + day,
        title: `신년 행사 ${day}`,
        start: `${nextYear}-01-0${day}T10:00:00`,
        end: `${nextYear}-01-0${day}T12:00:00`,
      }),
    );
    const getSectionProps = () => jest.mocked(ScheduleCalendarSection).mock.lastCall![0];

    it('다른 달을 보고 있어도 오늘 기준으로 가까운 2개를 넘긴다', () => {
      mockViewing.year = 2020;
      mockViewing.month = 1;
      setSchedules([
        createSchedule({ id: 10, start: '2020-01-01T10:00:00', end: '2020-01-01T12:00:00' }),
      ]);
      setUpcomingSchedules(upcoming);

      renderContent();

      expect(getSectionProps().upcomingSchedules.map((s) => s.id)).toEqual([11, 12]);
    });

    it('보고 있는 달에 없는 일정을 눌러도 상세가 열린다', async () => {
      jest.mocked(useIsTablet).mockReturnValue(true);
      setSchedules([]);
      setUpcomingSchedules(upcoming);
      renderContent();

      const { onScheduleClick, upcomingSchedules } = getSectionProps();
      act(() => onScheduleClick(upcomingSchedules[0]));

      expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    });
  });

  describe('모바일 일정 상세', () => {
    it('일정을 누르면 상세 화면으로 바뀌고 하단 바를 숨긴다', async () => {
      const user = renderContent();

      await openMobileDetail(user, '팀 회의');

      expect(screen.queryByRole('heading', { name: '일정 관리' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: '일정 모아보기' })).not.toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('뒤로 가기를 누르면 캘린더 화면으로 돌아온다', async () => {
      const user = renderContent();
      await openMobileDetail(user, '팀 회의');

      await user.click(screen.getByRole('button', { name: '뒤로 가기' }));

      expect(screen.getByRole('heading', { name: '일정 관리' })).toBeInTheDocument();
    });

    it('일반 일정을 삭제 확인하면 일정 삭제를 요청한다', async () => {
      const user = renderContent();
      await openMobileDetail(user, '팀 회의');

      await user.click(screen.getByRole('button', { name: '삭제' }));
      expect(
        screen.getByRole('alertdialog', { name: '해당 일반 일정을 삭제하시겠어요?' }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '삭제' }));

      expect(mockDeleteSchedule).toHaveBeenCalledWith(1, expect.anything());
    });

    it('세션은 날짜와 관계없이 삭제 확인 후 세션 삭제를 요청한다 (진행 중 여부는 서버가 판정)', async () => {
      const user = renderContent();
      await openMobileDetail(user, '정기 세션');

      await user.click(screen.getByRole('button', { name: '삭제' }));
      expect(
        await screen.findByRole('alertdialog', { name: '해당 세션을 삭제하시겠어요?' }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '삭제' }));

      expect(mockSubmitDeleteSession).toHaveBeenCalledWith(
        2,
        'THIS_ONLY',
        false,
        expect.anything(),
      );
    });
  });

  describe('일정 수정 방식', () => {
    it.each([
      ['팀 회의', '일반 일정 수정'],
      ['정기 세션', '세션 수정'],
    ])(
      '모바일에서 [%s]을 수정하면 모달 대신 페이지를 열고, 닫으면 캘린더로 돌아온다',
      async (title, pageName) => {
        const user = renderContent();
        await openMobileDetail(user, title);

        await user.click(screen.getByRole('button', { name: '수정' }));

        const page = await screen.findByRole('region', { name: pageName });
        expect(EditScheduleModal).not.toHaveBeenCalled();
        expect(EditSessionModal).not.toHaveBeenCalled();
        expect(screen.getByRole('heading', { name: '일정 관리', hidden: true })).not.toBeVisible();

        await user.click(within(page).getByRole('button', { name: '닫기' }));
        expect(page).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: '일정 관리' })).toBeVisible();
        expect(EditScheduleModal).not.toHaveBeenCalled();
        expect(EditSessionModal).not.toHaveBeenCalled();
      },
    );

    it('수정 페이지를 연 채 폭이 넓어지면 모달로 바뀐다', async () => {
      const { rerender } = render(<ScheduleManagementContent />, {
        wrapper: createWrapper(createQueryClient()),
      });
      const user = userEvent.setup();
      await openMobileDetail(user, '팀 회의');
      await user.click(screen.getByRole('button', { name: '수정' }));
      await screen.findByRole('region', { name: '일반 일정 수정' });

      jest.mocked(useIsTablet).mockReturnValue(true);
      rerender(<ScheduleManagementContent />);

      expect(screen.queryByRole('region', { name: '일반 일정 수정' })).not.toBeInTheDocument();
      expect(jest.mocked(EditScheduleModal).mock.lastCall?.[0].open).toBe(true);
    });

    it('수정 모달을 연 채 폭이 좁아지면 페이지로 바뀐다', async () => {
      jest.mocked(useIsTablet).mockReturnValue(true);
      const { rerender } = render(<ScheduleManagementContent />, {
        wrapper: createWrapper(createQueryClient()),
      });
      const user = userEvent.setup();
      await openModalDetail(user, '팀 회의');
      await user.click(screen.getByRole('button', { name: '수정' }));
      await waitFor(() =>
        expect(jest.mocked(EditScheduleModal).mock.lastCall?.[0].open).toBe(true),
      );

      jest.mocked(useIsTablet).mockReturnValue(false);
      rerender(<ScheduleManagementContent />);

      expect(screen.getByRole('region', { name: '일반 일정 수정' })).toBeInTheDocument();
    });
  });

  describe('반복 정기모임의 회차', () => {
    const SCOPE_DIALOG_NAME = /반복 설정이 되어있는 세션이에요/;
    const getEditModalProps = () => jest.mocked(EditSessionModal).mock.lastCall?.[0];

    it('모바일에서 수정하면 세션이 속한 반복 그룹 정보를 수정 페이지에 넘긴다', async () => {
      mockSessionGroups([createGroup()]);
      const user = renderContent();
      await openMobileDetail(user, '정기 세션');

      await user.click(screen.getByRole('button', { name: '수정' }));

      await screen.findByRole('region', { name: '세션 수정' });
      expect(jest.mocked(MobileSessionEditPage).mock.lastCall?.[0]).toMatchObject({
        sessionId: 2,
        groupId: 5,
        isRecurring: true,
        isChildOfRecurringGroup: true,
      });
    });

    it('태블릿 이상에서 수정하면 세션이 속한 반복 그룹을 수정 모달에 넘긴다', async () => {
      jest.mocked(useIsTablet).mockReturnValue(true);
      mockSessionGroups([createGroup()]);
      const user = renderContent();
      await openModalDetail(user, '정기 세션');

      await user.click(screen.getByRole('button', { name: '수정' }));

      await waitFor(() => expect(getEditModalProps()?.target.title).toBe('정기 세션'));
      expect(getEditModalProps()?.parentGroup?.groupId).toBe(5);
    });

    it.each([null, 'NONE'] as const)(
      '반복 유형이 %s인 단발 세션은 그룹 없이 수정 모달을 연다',
      async (recurrenceType) => {
        jest.mocked(useIsTablet).mockReturnValue(true);
        mockSessionGroups([createGroup({ groupId: null, recurrenceType })]);
        const user = renderContent();
        await openModalDetail(user, '정기 세션');

        await user.click(screen.getByRole('button', { name: '수정' }));

        await waitFor(() => expect(getEditModalProps()).toBeDefined());
        expect(getEditModalProps()?.parentGroup).toBeUndefined();
      },
    );

    it.each([
      ['이 세션 일정만 삭제', 'THIS_ONLY'],
      ['이후 모든 세션 일정 삭제', 'THIS_AND_FUTURE'],
    ])('삭제에서 [%s]를 고르면 %s 범위로 요청한다', async (label, scope) => {
      mockSessionGroups([createGroup()]);
      const user = renderContent();
      await openMobileDetail(user, '정기 세션');

      await user.click(screen.getByRole('button', { name: '삭제' }));
      await screen.findByRole('alertdialog', { name: SCOPE_DIALOG_NAME });
      await user.click(screen.getByRole('button', { name: label }));

      expect(mockSubmitDeleteSession).toHaveBeenCalledWith(2, scope, false, expect.anything());
    });

    it.each(['수정', '삭제'])(
      '그룹 조회가 실패하면 [%s]를 진행하지 않고 오류를 안내한다',
      async (name) => {
        server.use(http.get(SESSION_LIST_URL, () => new HttpResponse(null, { status: 500 })));
        const user = renderContent();
        await openMobileDetail(user, '정기 세션');

        await user.click(screen.getByRole('button', { name }));

        expect(await screen.findByRole('alert')).toHaveTextContent(GROUP_ERROR_MESSAGE);
        expect(MobileSessionEditPage).not.toHaveBeenCalled();
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      },
    );

    it('태블릿 이상에서도 상세 모달 안에 오류를 안내하고, 다시 시도하면 수정을 이어서 연다', async () => {
      jest.mocked(useIsTablet).mockReturnValue(true);
      server.use(http.get(SESSION_LIST_URL, () => new HttpResponse(null, { status: 500 })));
      const user = renderContent();
      await openModalDetail(user, '정기 세션');

      await user.click(screen.getByRole('button', { name: '수정' }));
      const dialog = screen.getByRole('alertdialog');
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(GROUP_ERROR_MESSAGE);
      expect(EditSessionModal).not.toHaveBeenCalled();

      const group = createGroup();
      mockSessionGroups([group]);
      await user.click(within(dialog).getByRole('button', { name: '다시 시도' }));

      await waitFor(() =>
        expect(jest.mocked(EditSessionModal).mock.lastCall?.[0]).toMatchObject({
          open: true,
          parentGroup: { groupId: group.groupId },
        }),
      );
    });

    it('삭제를 다시 시도하는 동안 버튼을 비활성화하고, 성공하면 삭제 범위를 묻는다', async () => {
      server.use(http.get(SESSION_LIST_URL, () => new HttpResponse(null, { status: 500 })));
      const user = renderContent();
      await openMobileDetail(user, '정기 세션');
      await user.click(screen.getByRole('button', { name: '삭제' }));
      await screen.findByRole('alert');

      let respond = () => {};
      const pending = new Promise<void>((resolve) => {
        respond = resolve;
      });
      server.use(
        http.get(SESSION_LIST_URL, async () => {
          await pending;
          return HttpResponse.json({
            code: 200,
            message: '성공',
            data: { thisWeek: [], sessions: [createGroup()] },
          });
        }),
      );
      await user.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeDisabled();
      respond();

      expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
      expect(screen.queryByText(GROUP_ERROR_MESSAGE)).not.toBeInTheDocument();
      expect(MobileSessionEditPage).not.toHaveBeenCalled();
    });

    it.each([
      ['모바일', false],
      ['태블릿 이상', true],
    ])(
      '%s에서 상세와 그룹 조회가 모두 실패하면 안내를 하나만 표시하고, 다시 시도하면 둘 다 재조회한다',
      async (_, isTablet) => {
        jest.mocked(useIsTablet).mockReturnValue(isTablet);
        const onDetailRequest = jest.fn();
        server.use(
          http.get(SESSION_LIST_URL, () => new HttpResponse(null, { status: 500 })),
          http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', () => {
            onDetailRequest();
            return new HttpResponse(null, { status: 500 });
          }),
        );
        const user = renderContent();
        await (isTablet ? openModalDetail : openMobileDetail)(user, '정기 세션');
        expect(await screen.findByRole('alert')).toHaveTextContent(
          '상세 정보를 불러오지 못했습니다.',
        );

        await user.click(screen.getByRole('button', { name: '삭제' }));
        await screen.findByText(GROUP_ERROR_MESSAGE);
        expect(screen.getAllByRole('alert')).toHaveLength(1);

        onDetailRequest.mockClear();
        mockSessionGroups([createGroup()]);
        await user.click(screen.getByRole('button', { name: '다시 시도' }));

        expect(await screen.findByText('이 세션 일정만 삭제')).toBeInTheDocument();
        expect(onDetailRequest).toHaveBeenCalled();
      },
    );

    it('상세를 닫았다가 다시 열면 이전 오류 안내가 남지 않는다', async () => {
      server.use(http.get(SESSION_LIST_URL, () => new HttpResponse(null, { status: 500 })));
      const user = renderContent();
      await openMobileDetail(user, '정기 세션');
      await user.click(screen.getByRole('button', { name: '수정' }));
      await screen.findByRole('alert');

      await user.click(screen.getByRole('button', { name: '뒤로 가기' }));
      await openMobileDetail(user, '정기 세션');

      expect(screen.queryByText(GROUP_ERROR_MESSAGE)).not.toBeInTheDocument();
    });

    it.each([
      ['모바일', '수정'],
      ['모바일', '삭제'],
      ['태블릿 이상', '수정'],
      ['태블릿 이상', '삭제'],
    ])('%s에서 그룹 조회 중 상세를 닫으면 [%s]가 뒤늦게 열리지 않는다', async (viewport, name) => {
      const isTablet = viewport !== '모바일';
      jest.mocked(useIsTablet).mockReturnValue(isTablet);
      let respond = () => {};
      const closed = new Promise<void>((resolve) => {
        respond = resolve;
      });
      const onResponse = jest.fn();
      server.use(
        http.get(SESSION_LIST_URL, async () => {
          await closed;
          onResponse();
          return HttpResponse.json({
            code: 200,
            message: '성공',
            data: { thisWeek: [], sessions: [createGroup()] },
          });
        }),
      );
      const user = renderContent();
      await (isTablet ? openModalDetail : openMobileDetail)(user, '정기 세션');

      await user.click(screen.getByRole('button', { name }));
      await user.click(screen.getByRole('button', { name: isTablet ? '닫기' : '뒤로 가기' }));
      respond();
      await waitFor(() => expect(onResponse).toHaveBeenCalled());
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

      expect(MobileSessionEditPage).not.toHaveBeenCalled();
      expect(EditSessionModal).not.toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });

  it('태블릿 이상에서는 일정을 누르면 상세 모달을 열고 어드민 상세 API 내용으로 채운다', async () => {
    jest.mocked(useIsTablet).mockReturnValue(true);
    const user = renderContent();

    await user.click(screen.getByRole('button', { name: /팀 회의/ }));

    // 응답 전에는 목록 데이터, 응답 후에는 상세 API 데이터
    expect(await screen.findByRole('alertdialog', { name: '상세 일정' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '일정 상세' })).not.toBeInTheDocument();
  });

  describe('월 이동', () => {
    beforeEach(() => {
      mockViewing.year = 2026;
      mockViewing.month = 6;
    });

    it('연·월을 누르면 월 이동 화면을 열고 하단 바를 숨긴다', async () => {
      const user = renderContent();

      await user.click(screen.getByRole('button', { name: '2026.06, 월 선택' }));

      expect(screen.getByRole('heading', { name: '월 이동' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: '일정 모아보기' })).not.toBeInTheDocument();
    });

    it('다른 연도로 넘긴 뒤 월을 고르면 그 연·월로 이동하고 캘린더로 돌아온다', async () => {
      const user = renderContent();
      await user.click(screen.getByRole('button', { name: '2026.06, 월 선택' }));

      await user.click(screen.getByRole('button', { name: '다음 연도' }));
      await user.click(screen.getByRole('button', { name: '2027년 3월' }));

      expect(mockGoToYearMonth).toHaveBeenCalledWith(2027, 3);
      expect(screen.getByRole('heading', { name: '일정 관리' })).toBeInTheDocument();
    });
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

    render(<ScheduleManagementContent />, { wrapper: createWrapper(createQueryClient()) });

    expect(mockSelectCardinalNumber).toHaveBeenCalledWith(7);
    expect(screen.getByDisplayValue('쓰던 일정')).toBeInTheDocument();
  });
});
