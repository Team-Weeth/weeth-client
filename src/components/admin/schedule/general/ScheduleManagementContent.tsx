'use client';

import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { ScheduleManagementHeader } from '@/components/admin/schedule/general/ScheduleManagementHeader';
import {
  ScheduleFilterChips,
  type ScheduleFilter,
} from '@/components/admin/schedule/general/ScheduleFilterChips';
import { ScheduleCalendarSection } from '@/components/admin/schedule/general/ScheduleCalendarSection';
import { AdminScheduleMobileScreen } from '@/components/admin/schedule/general/AdminScheduleMobileScreen';
import { MobileScheduleCreatePage } from '@/components/admin/schedule/general/MobileScheduleCreatePage';
import { MobileScheduleEditPage } from '@/components/admin/schedule/general/MobileScheduleEditPage';
import { MobileSessionEditPage } from '@/components/admin/schedule/general/MobileSessionEditPage';
import { CreateScheduleModal } from '@/components/admin/schedule/modal/CreateScheduleModal';
import { EditScheduleModal } from '@/components/admin/schedule/modal/EditScheduleModal';
import { EditSessionModal } from '@/components/admin/schedule/modal/EditSessionModal';
import { AdminScheduleDetailModal } from '@/components/admin/schedule/modal/AdminScheduleDetailModal';
import { ScheduleDeleteAlertDialog } from '@/components/admin/schedule/modal/ScheduleDeleteAlertDialog';
import { CustomAlertDialog } from '@/components/alert/CustomAlertDialog';
import { useClubId } from '@/stores';
import { useCardinalSelector } from '@/hooks/useCardinalSelector';
import { useLastTarget } from '@/hooks/useLastTarget';
import { useMonthNavigator } from '@/hooks/useMonthNavigator';
import {
  createScheduleFormDraftStore,
  ScheduleFormDraftContext,
} from '@/hooks/admin/useScheduleFormDraft';
import { useIsScheduleFormInPage } from '@/hooks/admin/useScheduleFormPresentation';
import { useIsTablet } from '@/hooks/useIsTablet';
import {
  useReopenScheduleForm,
  type ScheduleFormTarget,
} from '@/hooks/admin/useReopenScheduleForm';
import { useSessionMutations } from '@/hooks/admin/useSessionMutations';
import {
  useAdminCalendarSchedules,
  useAdminUpcomingSchedules,
  useDeleteSchedule,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import { useParentSessionGroup } from '@/hooks/queries/admin/useParentSessionGroup';
import { RECURRING_SESSION_DELETE_COPY } from '@/constants/admin/session.constants';
import {
  filterUpcomingSchedules,
  matchesScheduleQuery,
  toCalendarScheduleDetail,
  toMonthlyCalendarSchedules,
} from '@/utils/admin/scheduleUtils';
import { MAX_UPCOMING_SCHEDULES } from '@/constants/admin/schedule.constants';
import { resolveSessionEditContext } from '@/utils/admin/scheduleFormUtils';
import { toSessionStatus } from '@/utils/admin/sessionUtils';
import { toDateInputValue } from '@/utils/shared/date';
import {
  buildCalendarCells,
  buildScheduleMap,
  isScheduleOnDate,
  toDisplayEndDateStr,
  toKSTDateStr,
} from '@/utils/shared/calendar';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup, SessionUpdateScope } from '@/types/admin/session';
import type { ScheduleDetail } from '@/types/calendar';

type DetailAction = 'edit' | 'delete';

function toAdminSession(schedule: Schedule, isRecurring: boolean): AdminSession {
  return {
    id: schedule.id,
    cardinal: schedule.cardinal,
    title: schedule.title,
    start: schedule.start,
    end: schedule.end,
    status: toSessionStatus(schedule.sessionStatus, schedule.start, schedule.end, isRecurring),
  };
}

function ScheduleManagementContent() {
  const clubId = useClubId();
  const {
    cardinals,
    selectedCardinalId,
    setSelectedCardinalId,
    activeCardinal,
    selectCardinalNumber,
    currentCardinalNumber,
  } = useCardinalSelector();
  const { year, month, prev, next, goToToday, goToYearMonth } = useMonthNavigator();

  const [searchValue, setSearchValue] = useState('');
  const [activeFilter, setActiveFilter] = useState<ScheduleFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createType, setCreateType] = useState<ScheduleType>('EVENT');
  const [detailTarget, setDetailTarget] = useState<Schedule | null>(null);
  const [editTarget, setEditTarget] = useState<Schedule | null>(null);
  // 다이얼로그가 닫히는 애니메이션 동안에도 문구가 유지되도록 대상과 열림 상태를 분리한다.
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<Schedule | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  // 수정 대상 세션이 속한 반복 그룹. 단발 세션·일반 일정은 undefined
  const [parentGroup, setParentGroup] = useState<AdminSessionGroup>();
  const [isScopeDeleteDialogOpen, setIsScopeDeleteDialogOpen] = useState(false);
  // 그룹 조회 중 상세를 닫거나 다른 동작을 고르면 이전 동작을 무시하기 위한 번호
  const detailActionIdRef = useRef(0);
  const [failedDetailAction, setFailedDetailAction] = useState<{
    type: DetailAction;
    isRetrying: boolean;
  } | null>(null);
  const isTablet = useIsTablet();
  // 폭이 바뀌면 페이지와 모달을 서로 바꾸고, 입력값은 보관소로 이어감
  const isFormInPage = useIsScheduleFormInPage();
  const [formDraft] = useState(createScheduleFormDraftStore);
  // 닫히는 애니메이션 동안에도 모달 내용이 유지되도록 마지막 대상으로 렌더링
  const detailModalTarget = useLastTarget(detailTarget);
  const editModalTarget = useLastTarget(editTarget);
  const isMobileDetailOpen = detailTarget !== null && !isTablet;

  const getFormTarget = (): ScheduleFormTarget | null => {
    if (isCreateOpen) {
      return { kind: 'create', type: createType, cardinalNumber: currentCardinalNumber };
    }
    if (editTarget) return { kind: 'schedule', schedule: editTarget, parentGroup };
    return null;
  };

  useReopenScheduleForm(getFormTarget(), (target) => {
    if (target.kind === 'create') {
      selectCardinalNumber(target.cardinalNumber);
      setCreateType(target.type);
      setIsCreateOpen(true);
    } else if (target.kind === 'schedule') {
      setParentGroup(target.parentGroup);
      setEditTarget(target.schedule);
    }
  });

  const cardinalNumber = selectedCardinalId !== null ? activeCardinal?.cardinalNumber : undefined;
  const {
    data: monthly,
    isPending,
    isError: isCalendarError,
    refetch: refetchCalendar,
  } = useAdminCalendarSchedules(year, month, cardinalNumber);
  const {
    data: upcoming,
    isPending: isUpcomingPending,
    isError: isUpcomingError,
    refetch: refetchUpcoming,
  } = useAdminUpcomingSchedules(cardinalNumber);
  // 이미 받은 일정이 있으면 재조회가 실패해도 달력을 유지
  const isError = isCalendarError && !monthly;
  const retryCalendar = () => {
    refetchCalendar();
    if (isUpcomingError) refetchUpcoming();
  };
  const monthlySchedules = monthly?.schedules ?? [];
  // 달력 그리드용(앞뒤 회색 칸 포함)과, 보고 있는 달에 걸친 일정만 센 개수를 구분
  const schedules = toMonthlyCalendarSchedules(monthlySchedules, year, month);
  const viewingMonthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthSchedules = schedules.filter(
    (s) =>
      toKSTDateStr(s.start).slice(0, 7) <= viewingMonthPrefix &&
      toDisplayEndDateStr(s).slice(0, 7) >= viewingMonthPrefix,
  );
  const { mutate: deleteSchedule } = useDeleteSchedule();
  const { submitDeleteSession, forceConfirmDialog } = useSessionMutations();
  const { prefetchParentGroup, fetchParentGroup } = useParentSessionGroup();

  const matchesFilters = (s: Schedule) =>
    (activeFilter === 'all' || s.type === activeFilter) && matchesScheduleQuery(s, searchValue);
  const filtered = schedules.filter(matchesFilters);

  // counts (before search filter, after type would be meaningless; use raw schedules)
  const totalCount = monthSchedules.length;
  const eventCount = monthSchedules.filter((s) => s.type === 'EVENT').length;
  const sessionCount = monthSchedules.filter((s) => s.type === 'SESSION').length;

  // convert to calendar ScheduleDetail for shared components
  const calendarSchedules: ScheduleDetail[] = filtered.map(toCalendarScheduleDetail);
  const allCalendarSchedules: ScheduleDetail[] = schedules.map(toCalendarScheduleDetail);
  // 기간 일정은 시작일~종료일 모든 날짜에 점 표시
  const eventDates = [
    ...buildScheduleMap(calendarSchedules, buildCalendarCells(year, month)).keys(),
  ].map((dateStr) => new Date(`${dateStr}T00:00:00`));

  const upcomingSource = upcoming?.schedules ?? [];
  // 서버가 시작 시각 오름차순으로 응답하므로 앞에서부터 가까운 일정
  const upcomingSchedules = filterUpcomingSchedules(upcomingSource, new Date())
    .filter(matchesFilters)
    .slice(0, MAX_UPCOMING_SCHEDULES)
    .map(toCalendarScheduleDetail);

  // selected date schedules for mobile view
  // 사용자 캘린더(useCalendarScheduleData)와 같은 기준: 날짜를 고르지 않았으면 이번 달은 오늘, 다른 달은 그 달 1일.
  // 목록 데이터는 보고 있는 달의 그리드 범위뿐이라, 다른 달에서 오늘을 기준으로 삼으면 일정이 있어도 0개로 표시됨
  const today = toDateInputValue();
  const activeDateStr =
    selectedDate ?? (today.startsWith(viewingMonthPrefix) ? today : `${viewingMonthPrefix}-01`);
  const selectedDateSchedules = allCalendarSchedules.filter((s) =>
    isScheduleOnDate(s, activeDateStr),
  );

  const handleToggleDate = (dateStr: string) => {
    setSelectedDate((prev) => (prev === dateStr ? null : dateStr));
  };

  const handleCrossMonthDateClick = (dateStr: string, nextYear: number, nextMonth: number) => {
    goToYearMonth(nextYear, nextMonth);
    setSelectedDate(dateStr);
  };

  const handlePrevMonth = () => {
    prev();
    setSelectedDate(null);
  };

  const handleNextMonth = () => {
    next();
    setSelectedDate(null);
  };

  const handleGoToToday = () => {
    goToToday();
    setSelectedDate(null);
  };

  const handleScheduleClick = (schedule: ScheduleDetail) => {
    // 달력용으로 보정한 종료 일시 대신 원본 사용. 일반 일정과 정기모임은 id가 겹칠 수 있어 유형도 비교
    // 다가오는 일정은 보고 있는 달에 없을 수 있어 함께 검색
    const original = [...monthlySchedules, ...upcomingSource].find(
      (s) => s.id === schedule.id && s.type === schedule.type,
    );
    if (!original) return;
    prefetchParentGroup(original);
    setFailedDetailAction(null);
    setDetailTarget(original);
  };

  const closeDetail = () => {
    detailActionIdRef.current += 1;
    setDetailTarget(null);
  };

  /** 반복 그룹을 확인한 뒤 진행. 실패 시 반복 회차를 단발 세션으로 처리하지 않도록 중단 */
  const runWithParentGroup = async (
    schedule: Schedule,
    type: DetailAction,
    action: (group?: AdminSessionGroup) => void,
  ) => {
    const actionId = ++detailActionIdRef.current;
    setFailedDetailAction((prev) => prev && { type, isRetrying: true });
    const result = await fetchParentGroup(schedule).then(
      (group) => ({ group }),
      () => null,
    );
    if (actionId !== detailActionIdRef.current) return;
    if (!result) {
      setFailedDetailAction({ type, isRetrying: false });
      return;
    }
    setFailedDetailAction(null);
    action(result.group);
  };

  const handleDetailEdit = (schedule: Schedule) => {
    runWithParentGroup(schedule, 'edit', (group) => {
      setParentGroup(group);
      setDetailTarget(null);
      formDraft.clear();
      setEditTarget(schedule);
    });
  };

  const handleDetailDelete = (schedule: Schedule) => {
    runWithParentGroup(schedule, 'delete', (group) => {
      setDeleteConfirmTarget(schedule);
      if (group) setIsScopeDeleteDialogOpen(true);
      else setIsDeleteDialogOpen(true);
    });
  };

  const detailActionError =
    failedDetailAction && detailModalTarget
      ? {
          message: '세션의 반복 정보를 불러오지 못했습니다. 다시 시도해 주세요.',
          isRetrying: failedDetailAction.isRetrying,
          onRetry: () =>
            failedDetailAction.type === 'edit'
              ? handleDetailEdit(detailModalTarget)
              : handleDetailDelete(detailModalTarget),
        }
      : null;

  const handleDeleteConfirm = (scope: SessionUpdateScope = 'THIS_ONLY') => {
    if (!deleteConfirmTarget) return;
    const onSuccess = () => {
      setIsDeleteDialogOpen(false);
      setIsScopeDeleteDialogOpen(false);
      closeDetail();
    };
    if (deleteConfirmTarget.type === 'SESSION') {
      submitDeleteSession(deleteConfirmTarget.id, scope, false, { onSuccess });
    } else {
      deleteSchedule(deleteConfirmTarget.id, { onSuccess });
    }
  };

  const handleEditDelete = (schedule: Schedule) => {
    if (schedule.type === 'SESSION') {
      submitDeleteSession(schedule.id, 'THIS_ONLY', false, {
        onSuccess: () => setEditTarget(null),
      });
    } else {
      deleteSchedule(schedule.id, {
        onSuccess: () => setEditTarget(null),
      });
    }
  };

  const openCreate = (tab: ScheduleType) => {
    setCreateType(tab);
    formDraft.clear();
    setIsCreateOpen(true);
  };

  const isCreatePageOpen = isCreateOpen && isFormInPage;
  const pageEditTarget = isFormInPage ? editTarget : null;
  const isFormPageOpen = isCreatePageOpen || pageEditTarget !== null;
  const closeEdit = () => setEditTarget(null);
  // '전체'면 null로 두고 생성 폼에서 직접 선택
  const createCardinalNumber = activeCardinal?.cardinalNumber ?? null;

  return (
    <ScheduleFormDraftContext value={formDraft}>
      {isCreatePageOpen && (
        <MobileScheduleCreatePage
          type={createType}
          cardinalNumber={createCardinalNumber}
          onClose={() => setIsCreateOpen(false)}
        />
      )}

      {pageEditTarget?.type === 'EVENT' && (
        <MobileScheduleEditPage
          key={pageEditTarget.id}
          schedule={pageEditTarget}
          onClose={closeEdit}
          onDelete={handleEditDelete}
        />
      )}

      {pageEditTarget?.type === 'SESSION' && (
        <MobileSessionEditPage
          key={pageEditTarget.id}
          {...resolveSessionEditContext(
            toAdminSession(pageEditTarget, parentGroup !== undefined),
            parentGroup,
          )}
          sessionId={pageEditTarget.id}
          onClose={closeEdit}
        />
      )}

      {/* 생성·수정 페이지가 떠 있는 동안에는 선택 날짜·스크롤을 유지하도록 언마운트하지 않고 숨김 */}
      <AdminScheduleMobileScreen
        hidden={isFormPageOpen}
        year={year}
        month={month}
        selectedDate={selectedDate}
        activeDateStr={activeDateStr}
        schedules={allCalendarSchedules}
        selectedDateSchedules={selectedDateSchedules}
        cardinals={cardinals}
        activeCardinal={activeCardinal}
        isPending={isPending}
        isError={isError}
        onRetry={retryCalendar}
        detailTarget={isMobileDetailOpen ? detailTarget : null}
        overviewHref={`/${clubId}/admin/schedule/overview?year=${year}&month=${month}`}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onGoToToday={handleGoToToday}
        onSelectYearMonth={(nextYear, nextMonth) => {
          goToYearMonth(nextYear, nextMonth);
          setSelectedDate(null);
        }}
        onDateClick={handleToggleDate}
        onCrossMonthDateClick={handleCrossMonthDateClick}
        onCardinalSelect={setSelectedCardinalId}
        onCardinalSelectAll={() => setSelectedCardinalId(null)}
        onScheduleClick={handleScheduleClick}
        onCloseDetail={closeDetail}
        onEditDetail={handleDetailEdit}
        onDeleteDetail={handleDetailDelete}
        detailActionError={detailActionError}
        onCreate={openCreate}
      />

      {/* Desktop view */}
      <AdminPageContainer className={cn('hidden', !isFormPageOpen && 'tablet:flex')}>
        <div className="tablet:p-700 flex min-w-0 flex-col p-400">
          {/* Header row */}
          <ScheduleManagementHeader
            searchValue={searchValue}
            onSearchValueChange={setSearchValue}
            cardinals={cardinals}
            activeCardinal={activeCardinal}
            onCardinalSelect={setSelectedCardinalId}
            onCardinalSelectAll={() => setSelectedCardinalId(null)}
          />

          {/* Filter chips + Month nav row + CalendarGrid */}
          <div className="flex flex-col gap-[22px]">
            <ScheduleFilterChips
              totalCount={totalCount}
              eventCount={eventCount}
              sessionCount={sessionCount}
              isPending={isPending}
              isError={isError}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
            />

            <ScheduleCalendarSection
              year={year}
              month={month}
              calendarSchedules={calendarSchedules}
              isSearching={searchValue.trim() !== ''}
              selectedDate={selectedDate}
              eventDates={eventDates}
              upcomingSchedules={upcomingSchedules}
              isUpcomingPending={isUpcomingPending}
              isUpcomingError={isUpcomingError}
              onRetryUpcoming={refetchUpcoming}
              isPending={isPending}
              isError={isError}
              onRetry={retryCalendar}
              clubId={clubId}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onGoToToday={handleGoToToday}
              onToggleDate={handleToggleDate}
              onCrossMonthDateClick={handleCrossMonthDateClick}
              onScheduleClick={handleScheduleClick}
              onCreateSchedule={openCreate}
            />
          </div>
        </div>
      </AdminPageContainer>

      {/* Modals (shared between mobile and desktop) */}
      {!isFormInPage && (
        <CreateScheduleModal
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          cardinalNumber={createCardinalNumber}
          activeTab={createType}
        />
      )}

      {/* 태블릿 이상은 모달, 모바일은 위의 AdminScheduleMobileDetailView 화면으로 상세를 표시한다. */}
      {detailModalTarget && isTablet && (
        <AdminScheduleDetailModal
          key={`detail-${detailModalTarget.type}-${detailModalTarget.id}`}
          open={detailTarget !== null}
          onOpenChange={(open) => {
            if (!open) closeDetail();
          }}
          schedule={detailModalTarget}
          onEdit={handleDetailEdit}
          onDelete={handleDetailDelete}
          actionError={detailActionError}
        />
      )}

      {!isFormInPage && editModalTarget?.type === 'EVENT' && (
        <EditScheduleModal
          key={editModalTarget.id}
          open={editTarget !== null}
          onOpenChange={(open) => {
            if (!open) closeEdit();
          }}
          schedule={editModalTarget}
          onDelete={handleEditDelete}
        />
      )}

      {!isFormInPage && editModalTarget?.type === 'SESSION' && (
        <EditSessionModal
          key={editModalTarget.id}
          open={editTarget !== null}
          onOpenChange={(open) => {
            if (!open) closeEdit();
          }}
          target={toAdminSession(editModalTarget, parentGroup !== undefined)}
          parentGroup={parentGroup}
        />
      )}

      <ScheduleDeleteAlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        scheduleType={deleteConfirmTarget?.type}
        onConfirm={() => handleDeleteConfirm()}
      />

      {/* TODO: [디자인] 일정 상세의 반복 회차 삭제 범위 선택 시안 확정 필요 (WTH-75) */}
      <CustomAlertDialog
        open={isScopeDeleteDialogOpen}
        onOpenChange={setIsScopeDeleteDialogOpen}
        {...RECURRING_SESSION_DELETE_COPY}
        cancelLabel="취소"
        onAction={() => handleDeleteConfirm('THIS_ONLY')}
        onSecondAction={() => handleDeleteConfirm('THIS_AND_FUTURE')}
        placement="center"
      />

      {forceConfirmDialog}
    </ScheduleFormDraftContext>
  );
}

export { ScheduleManagementContent };
