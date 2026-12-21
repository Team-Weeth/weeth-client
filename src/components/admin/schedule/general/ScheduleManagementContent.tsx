'use client';

import { useState } from 'react';
import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { ScheduleManagementHeader } from '@/components/admin/schedule/general/ScheduleManagementHeader';
import {
  ScheduleFilterChips,
  type ScheduleFilter,
} from '@/components/admin/schedule/general/ScheduleFilterChips';
import { ScheduleCalendarSection } from '@/components/admin/schedule/general/ScheduleCalendarSection';
import { AdminScheduleMobileScreen } from '@/components/admin/schedule/general/AdminScheduleMobileScreen';
import { CreateScheduleModal } from '@/components/admin/schedule/modal/CreateScheduleModal';
import { EditScheduleModal } from '@/components/admin/schedule/modal/EditScheduleModal';
import { EditSessionModal } from '@/components/admin/schedule/modal/EditSessionModal';
import { AdminScheduleDetailModal } from '@/components/admin/schedule/modal/AdminScheduleDetailModal';
import { ScheduleDeleteAlertDialog } from '@/components/admin/schedule/modal/ScheduleDeleteAlertDialog';
import { useClubId } from '@/stores';
import { useCardinalSelector } from '@/hooks/useCardinalSelector';
import { useLastTarget } from '@/hooks/useLastTarget';
import { useMonthNavigator } from '@/hooks/useMonthNavigator';
import { useIsTablet } from '@/hooks/useIsTablet';
import { useSessionMutations } from '@/hooks/admin/useSessionMutations';
import {
  useAdminCalendarSchedules,
  useAdminUpcomingSchedules,
  useDeleteSchedule,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import {
  filterUpcomingSchedules,
  matchesScheduleQuery,
  toCalendarScheduleDetail,
  toMonthlyCalendarSchedules,
} from '@/utils/admin/scheduleUtils';
import { MAX_UPCOMING_SCHEDULES } from '@/constants/admin/schedule.constants';
import { toSessionStatus } from '@/utils/admin/sessionUtils';
import { toDateInputValue } from '@/utils/shared/date';
import {
  buildCalendarCells,
  buildScheduleMap,
  isScheduleOnDate,
  toKSTDateStr,
} from '@/utils/shared/calendar';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { ScheduleDetail } from '@/types/calendar';

function ScheduleManagementContent() {
  const clubId = useClubId();
  const { cardinals, selectedCardinalId, setSelectedCardinalId, activeCardinal, latestCardinal } =
    useCardinalSelector();
  const { year, month, prev, next, goToToday, goToYearMonth } = useMonthNavigator();

  const [searchValue, setSearchValue] = useState('');
  const [activeFilter, setActiveFilter] = useState<ScheduleFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalTab, setCreateModalTab] = useState<ScheduleType>('EVENT');
  const [detailTarget, setDetailTarget] = useState<Schedule | null>(null);
  const [editTarget, setEditTarget] = useState<Schedule | null>(null);
  // 다이얼로그가 닫히는 애니메이션 동안에도 문구가 유지되도록 대상과 열림 상태를 분리한다.
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<Schedule | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const isTablet = useIsTablet();
  // 닫히는 애니메이션 동안에도 모달 내용이 유지되도록 마지막 대상으로 렌더링
  const detailModalTarget = useLastTarget(detailTarget);
  const editModalTarget = useLastTarget(editTarget);
  const isMobileDetailOpen = detailTarget !== null && !isTablet;

  const cardinalNumber = selectedCardinalId !== null ? activeCardinal?.cardinalNumber : undefined;
  const {
    data: monthly,
    isPending,
    isError,
  } = useAdminCalendarSchedules(year, month, cardinalNumber);
  const {
    data: upcoming,
    isPending: isUpcomingPending,
    isError: isUpcomingError,
  } = useAdminUpcomingSchedules(cardinalNumber);
  const monthlySchedules = monthly?.schedules ?? [];
  // 달력 그리드용(앞뒤 회색 칸 포함)과, 보고 있는 달에 걸친 일정만 센 개수를 구분
  const schedules = toMonthlyCalendarSchedules(monthlySchedules, year, month);
  const viewingMonthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthSchedules = schedules.filter(
    (s) =>
      toKSTDateStr(s.start).slice(0, 7) <= viewingMonthPrefix &&
      toKSTDateStr(s.end).slice(0, 7) >= viewingMonthPrefix,
  );
  const { mutate: deleteSchedule } = useDeleteSchedule();
  const { submitCreate, submitDeleteSession, forceConfirmDialog } = useSessionMutations();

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
    if (original) setDetailTarget(original);
  };

  const handleDetailEdit = (schedule: Schedule) => {
    setDetailTarget(null);
    setEditTarget(schedule);
  };

  const handleDetailDelete = (schedule: Schedule) => {
    setDeleteConfirmTarget(schedule);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deleteConfirmTarget) return;
    const onSuccess = () => {
      setIsDeleteDialogOpen(false);
      setDetailTarget(null);
    };
    if (deleteConfirmTarget.type === 'SESSION') {
      submitDeleteSession(deleteConfirmTarget.id, 'THIS_ONLY', false, { onSuccess });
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

  const openCreateModal = (tab: ScheduleType) => {
    setCreateModalTab(tab);
    setCreateModalOpen(true);
  };

  return (
    <>
      <AdminScheduleMobileScreen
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
        onCloseDetail={() => setDetailTarget(null)}
        onEditDetail={handleDetailEdit}
        onDeleteDetail={handleDetailDelete}
        onCreate={openCreateModal}
      />

      {/* Desktop view */}
      <AdminPageContainer className="tablet:flex hidden">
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
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
            />

            <ScheduleCalendarSection
              year={year}
              month={month}
              calendarSchedules={calendarSchedules}
              selectedDate={selectedDate}
              eventDates={eventDates}
              upcomingSchedules={upcomingSchedules}
              isUpcomingPending={isUpcomingPending}
              isUpcomingError={isUpcomingError}
              isPending={isPending}
              isError={isError}
              clubId={clubId}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onGoToToday={handleGoToToday}
              onToggleDate={handleToggleDate}
              onCrossMonthDateClick={handleCrossMonthDateClick}
              onScheduleClick={handleScheduleClick}
              onCreateSchedule={openCreateModal}
            />
          </div>
        </div>
      </AdminPageContainer>

      {/* Modals (shared between mobile and desktop) */}
      <CreateScheduleModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        cardinalNumber={activeCardinal?.cardinalNumber ?? latestCardinal?.cardinalNumber ?? null}
        activeTab={createModalTab}
        onCreateSession={(body) => submitCreate(body)}
      />

      {/* 태블릿 이상은 모달, 모바일은 위의 AdminScheduleMobileDetailView 화면으로 상세를 표시한다. */}
      {detailModalTarget && isTablet && (
        <AdminScheduleDetailModal
          key={`detail-${detailModalTarget.type}-${detailModalTarget.id}`}
          open={detailTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDetailTarget(null);
          }}
          schedule={detailModalTarget}
          onEdit={handleDetailEdit}
          onDelete={handleDetailDelete}
        />
      )}

      {editModalTarget?.type === 'EVENT' && (
        <EditScheduleModal
          key={editModalTarget.id}
          open={editTarget !== null}
          onOpenChange={(open) => {
            if (!open) setEditTarget(null);
          }}
          schedule={editModalTarget}
          onDelete={handleEditDelete}
        />
      )}

      {editModalTarget?.type === 'SESSION' && (
        <EditSessionModal
          key={editModalTarget.id}
          open={editTarget !== null}
          onOpenChange={(open) => {
            if (!open) setEditTarget(null);
          }}
          target={{
            id: editModalTarget.id,
            cardinal: editModalTarget.cardinal,
            title: editModalTarget.title,
            start: editModalTarget.start,
            end: editModalTarget.end,
            status: toSessionStatus(
              editModalTarget.sessionStatus,
              editModalTarget.start,
              editModalTarget.end,
            ),
          }}
        />
      )}

      <ScheduleDeleteAlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        scheduleType={deleteConfirmTarget?.type}
        onConfirm={handleDeleteConfirm}
      />

      {forceConfirmDialog}
    </>
  );
}

export { ScheduleManagementContent };
