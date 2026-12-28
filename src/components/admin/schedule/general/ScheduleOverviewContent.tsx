'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { AdminSearchInput } from '@/components/admin/AdminSearchInput';
import { CardinalDropdown } from '@/components/admin/CardinalDropdown';
import { MonthNavigator } from '@/components/admin/schedule/general/MonthNavigator';
import { ScheduleList } from '@/components/admin/schedule/general/ScheduleList';
import { ScheduleListSkeleton } from '@/components/admin/schedule/general/SchedulePageSkeleton';
import { MobileScheduleCreatePage } from '@/components/admin/schedule/general/MobileScheduleCreatePage';
import { MobileScheduleOverview } from '@/components/admin/schedule/general/MobileScheduleOverview';
import AdminBackIcon from '@/assets/icons/admin/ic_admin_back.svg';
import AdminPlusIcon from '@/assets/icons/admin/ic_admin_plus.svg';
import InfoCircleIcon from '@/assets/icons/info_circle.svg';
import { isRepeating } from '@/utils/admin/sessionScheduleListUtils';
import { formatShortYearMonth, matchesScheduleQuery } from '@/utils/admin/scheduleUtils';
import { useMonthNavigator } from '@/hooks/useMonthNavigator';
import { useCardinalSelector } from '@/hooks/useCardinalSelector';
import { useIsTablet } from '@/hooks/useIsTablet';
import {
  useReopenScheduleForm,
  type ScheduleFormTarget,
} from '@/hooks/admin/useReopenScheduleForm';
import { useSessionMutations } from '@/hooks/admin/useSessionMutations';
import {
  useAdminMonthlySchedules,
  useAdminMonthlySessionList,
  useDeleteSchedule,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import { tourTarget } from '@/tours/target';
import { ADMIN_SCHEDULE_OVERVIEW_TARGETS } from '@/tours/definitions/admin-schedule-overview';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

const SessionScheduleList = dynamic(
  () =>
    import('@/components/admin/schedule/general/SessionScheduleList').then((m) => ({
      default: m.SessionScheduleList,
    })),
  { loading: () => <ScheduleListSkeleton /> },
);

const CreateScheduleModal = dynamic(() =>
  import('@/components/admin/schedule/modal/CreateScheduleModal').then((m) => ({
    default: m.CreateScheduleModal,
  })),
);

const EditScheduleModal = dynamic(() =>
  import('@/components/admin/schedule/modal/EditScheduleModal').then((m) => ({
    default: m.EditScheduleModal,
  })),
);

const EditSessionModal = dynamic(() =>
  import('@/components/admin/schedule/modal/EditSessionModal').then((m) => ({
    default: m.EditSessionModal,
  })),
);

const FILTER_CHIPS: { key: ScheduleType; label: string }[] = [
  { key: 'EVENT', label: '일반 일정' },
  { key: 'SESSION', label: '세션' },
];

function ScheduleOverviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    cardinals,
    activeCardinal,
    latestCardinal,
    setSelectedCardinalId,
    selectCardinalNumber,
    currentCardinalNumber,
  } = useCardinalSelector();

  const {
    year: currentYear,
    month: currentMonth,
    prev: handlePrevMonth,
    next: handleNextMonth,
  } = useMonthNavigator(
    searchParams.get('year') ? Number(searchParams.get('year')) : undefined,
    searchParams.get('month') ? Number(searchParams.get('month')) : undefined,
  );

  const [searchValue, setSearchValue] = useState('');
  const isTablet = useIsTablet();
  const [activeFilter, setActiveFilter] = useState<ScheduleType>('EVENT');
  // 첫 렌더에는 페이드를 걸지 않고, 사용자가 탭을 바꾼 뒤부터 건다.
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);
  const handleFilterChange = (filter: ScheduleType) => {
    if (filter === activeFilter) return;
    setHasSwitchedTab(true);
    setActiveFilter(filter);
  };
  const tabContentMotion =
    hasSwitchedTab && 'animate-in fade-in duration-200 ease-out motion-reduce:animate-none';
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const chipContainerRef = useRef<HTMLDivElement>(null);
  const [chipIndicator, setChipIndicator] = useState({ left: 0, width: 0, visible: false });
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createType, setCreateType] = useState<ScheduleType>('EVENT');
  // 생성을 시작한 폭의 방식(모바일 페이지 / 모달)으로 고정. 이유는 아래 isEditingInPage와 같음
  const [isCreatingInPage, setIsCreatingInPage] = useState(false);
  const [editTarget, setEditTarget] = useState<Schedule | null>(null);
  const [editSessionTarget, setEditSessionTarget] = useState<{
    target: AdminSession | AdminSessionGroup;
    parentGroup?: AdminSessionGroup;
  } | null>(null);
  // 수정을 시작한 폭의 방식(모바일 페이지 / 모달)으로 고정. 편집 중 폭에 따라 바꾸면 편집기가 다시 마운트되어 입력값 유실
  const [isEditingInPage, setIsEditingInPage] = useState(false);

  const getFormTarget = (): ScheduleFormTarget | null => {
    if (isCreateOpen) {
      return {
        kind: 'create',
        type: createType,
        inPage: isCreatingInPage,
        cardinalNumber: currentCardinalNumber,
      };
    }
    if (editTarget) return { kind: 'schedule', schedule: editTarget, inPage: isEditingInPage };
    if (editSessionTarget) {
      return {
        kind: 'session',
        session: editSessionTarget.target,
        parentGroup: editSessionTarget.parentGroup,
        inPage: isEditingInPage,
      };
    }
    return null;
  };

  useReopenScheduleForm(getFormTarget(), (target) => {
    if (target.kind === 'create') {
      selectCardinalNumber(target.cardinalNumber);
      setCreateType(target.type);
      setIsCreatingInPage(target.inPage);
      setIsCreateOpen(true);
      return;
    }
    setIsEditingInPage(target.inPage);
    if (target.kind === 'schedule') setEditTarget(target.schedule);
    else setEditSessionTarget({ target: target.session, parentGroup: target.parentGroup });
  });

  const {
    data: monthly,
    isLoading: isEventLoading,
    isError: isEventError,
    refetch: refetchEvents,
  } = useAdminMonthlySchedules(currentYear, currentMonth, activeCardinal?.cardinalNumber);
  const {
    data: sessionData,
    isLoading: isSessionLoading,
    isError: isSessionError,
    refetch: refetchSessions,
  } = useAdminMonthlySessionList(currentYear, currentMonth, activeCardinal?.cardinalNumber);
  const schedules = monthly?.schedules ?? [];
  const sessionGroups = sessionData?.sessions ?? [];

  const { mutate: deleteSchedule } = useDeleteSchedule();
  const { forceConfirmDialog } = useSessionMutations();

  // 탭을 바꿀 때뿐 아니라 탭 영역 크기가 바뀔 때도 다시 잰다. 모바일 폭에서는 이 화면이 display:none이라
  // 너비가 0으로 재지므로, PC 폭으로 넓어지거나 탭 숫자가 바뀌어 칩 너비가 달라지면 다시 맞춰야 한다.
  useEffect(() => {
    const index = FILTER_CHIPS.findIndex((c) => c.key === activeFilter);
    const el = chipRefs.current[index];
    const container = chipContainerRef.current;
    if (!el || !container) return;

    const measure = () => {
      // 숨겨져 있을 때는 칩을 감춰 두어, 다시 보일 때 0 너비에서 늘어나는 전환이 생기지 않게 한다.
      setChipIndicator({ left: el.offsetLeft, width: el.offsetWidth, visible: el.offsetWidth > 0 });
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeFilter]);

  const chipCounts: Record<ScheduleType, number> = {
    EVENT: monthly?.eventCount ?? 0,
    SESSION: monthly?.sessionGroupCount ?? 0,
  };

  const eventFiltered = schedules.filter(
    (s) => s.type === 'EVENT' && matchesScheduleQuery(s, searchValue),
  );

  const sortedSchedules = [...eventFiltered].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  );

  const handleDelete = (schedule: Schedule) => {
    deleteSchedule(schedule.id, {
      onSuccess: () => setEditTarget(null),
    });
  };

  const handleEditSchedule = (schedule: Schedule) => {
    setIsEditingInPage(!isTablet);
    setEditTarget(schedule);
  };

  const handleEditGroup = (group: AdminSessionGroup) => {
    const firstSession = group.sessions[0];
    if (!firstSession) return;
    setIsEditingInPage(!isTablet);
    setEditSessionTarget({ target: isRepeating(group) ? group : firstSession });
  };

  const handleEditSession = (session: AdminSession) => {
    const parentGroup = sessionGroups.find((g) => g.sessions.some((s) => s.id === session.id));
    setIsEditingInPage(!isTablet);
    setEditSessionTarget({ target: session, parentGroup });
  };

  const openCreate = (tab: ScheduleType) => {
    setCreateType(tab);
    setIsCreatingInPage(!isTablet);
    setIsCreateOpen(true);
  };

  const pageEditSchedule = isEditingInPage && editTarget?.type === 'EVENT' ? editTarget : null;
  const pageEditSession = isEditingInPage ? editSessionTarget : null;
  const isCreatePageOpen = isCreateOpen && isCreatingInPage;
  const isFormPageOpen = isCreatePageOpen || pageEditSchedule !== null || pageEditSession !== null;
  const createCardinalNumber =
    activeCardinal?.cardinalNumber ?? latestCardinal?.cardinalNumber ?? null;

  return (
    <>
      <MobileScheduleOverview
        className="tablet:hidden"
        year={currentYear}
        month={currentMonth}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        cardinals={cardinals}
        activeCardinal={activeCardinal}
        onCardinalSelect={setSelectedCardinalId}
        onCardinalSelectAll={() => setSelectedCardinalId(null)}
        activeFilter={activeFilter}
        onFilterChange={handleFilterChange}
        chipCounts={chipCounts}
        searchValue={searchValue}
        onSearchValueChange={setSearchValue}
        schedules={sortedSchedules}
        isEventLoading={isEventLoading}
        isEventError={isEventError}
        onRetryEvents={() => refetchEvents()}
        sessionGroups={sessionGroups}
        isSessionLoading={isSessionLoading}
        isSessionError={isSessionError}
        onRetrySessions={() => refetchSessions()}
        onEditSchedule={handleEditSchedule}
        onDeleteSchedule={handleDelete}
        onEditGroup={handleEditGroup}
        onEditSession={handleEditSession}
        onCreate={openCreate}
        createPage={
          isCreatePageOpen ? (
            <MobileScheduleCreatePage
              type={createType}
              cardinalNumber={createCardinalNumber}
              onClose={() => setIsCreateOpen(false)}
            />
          ) : null
        }
        // 모바일에서 시작한 수정은 화면 안 페이지, 태블릿 이상에서 시작한 수정은 아래 모달
        editSchedule={pageEditSchedule}
        editSession={pageEditSession}
        onCloseEdit={() => {
          setEditTarget(null);
          setEditSessionTarget(null);
        }}
      />

      {/* 생성·수정 페이지를 연 채 폭이 넓어지면 페이지가 이 자리를 대신하므로 숨김 */}
      <AdminPageContainer className={cn('hidden h-full', !isFormPageOpen && 'tablet:flex')}>
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <div className="flex shrink-0 flex-col items-start gap-300 p-700">
            <Button
              variant="secondary"
              size="icon-md"
              aria-label="뒤로 가기"
              onClick={() => router.back()}
            >
              <Icon src={AdminBackIcon} size={24} className="text-icon-normal" />
            </Button>
            {/* TODO: [디자인] 모아보기 기수 선택 위치 확정 필요 */}
            {/* 기수는 탭 개수까지 함께 바꾸므로 목록 카드가 아닌 페이지 제목 줄에 배치 */}
            <div className="flex w-full items-center justify-between gap-400">
              <h1 className="typo-h2 text-text-strong">일정 모아보기</h1>
              <CardinalDropdown
                cardinals={cardinals}
                activeCardinal={activeCardinal}
                onSelect={setSelectedCardinalId}
                onSelectAll={() => setSelectedCardinalId(null)}
                withCard={false}
              />
            </div>
          </div>

          {/* Content */}
          <div className="flex min-h-0 flex-1 flex-col gap-[22px] px-700 pb-[26px]">
            {/* Filter chips */}
            <div
              ref={chipContainerRef}
              {...tourTarget(ADMIN_SCHEDULE_OVERVIEW_TARGETS.typeTabs)}
              className="bg-background relative flex h-12 w-fit shrink-0 items-center gap-[5px] overflow-hidden rounded-md px-[6px]"
            >
              {/* Sliding indicator */}
              <div
                style={{ left: chipIndicator.left, width: chipIndicator.width }}
                className={cn(
                  'border-line bg-container-floating absolute top-[6px] bottom-[6px] rounded-[10px] border',
                  chipIndicator.visible
                    ? 'transition-[left,width] duration-200 ease-out'
                    : 'opacity-0',
                )}
              />
              {/* Chip buttons */}
              {FILTER_CHIPS.map(({ key, label }, index) => {
                const isActive = activeFilter === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      chipRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => handleFilterChange(key)}
                    className={cn(
                      'typo-button2 relative flex cursor-pointer items-center justify-center rounded-[10px] px-400 py-200 whitespace-nowrap transition-colors duration-200',
                      isActive ? 'text-text-inverse' : 'text-text-alternative',
                    )}
                  >
                    {label} {chipCounts[key]}
                  </button>
                );
              })}
            </div>

            {/* Below chips: optional SESSION banner + main content card */}
            <div className="flex min-h-0 flex-1 flex-col gap-300">
              {activeFilter === 'SESSION' && (
                <div
                  className={cn(
                    'bg-background flex shrink-0 items-center gap-200 rounded-md px-300 py-400',
                    tabContentMotion,
                  )}
                >
                  <Icon src={InfoCircleIcon} size={20} className="text-icon-alternative shrink-0" />
                  <p className="typo-body2 text-text-normal">
                    세션은 출석을 진행할 동아리의 공식적인 모임을 관리합니다. 생성된 세션은 출석
                    관리에 자동으로 연결되며, 출석 내역 확인 및 수정은 출석 관리 탭에서
                    진행해주세요.
                  </p>
                </div>
              )}

              {/* Main content card */}
              <div className="bg-background flex min-h-0 flex-col gap-700 overflow-hidden rounded-lg p-600">
                <MonthNavigator
                  year={currentYear}
                  month={currentMonth}
                  onPrev={handlePrevMonth}
                  onNext={handleNextMonth}
                  formatLabel={formatShortYearMonth}
                  className="shrink-0 justify-start"
                />

                <div className="flex shrink-0 items-center justify-between gap-400">
                  <AdminSearchInput
                    value={searchValue}
                    onValueChange={setSearchValue}
                    iconSize={24}
                    {...tourTarget(ADMIN_SCHEDULE_OVERVIEW_TARGETS.search)}
                    // Figma 16084:100404 — 회색 카드 위의 흰 검색바 (492×48, radius 8, padding 12/16).
                    // 태블릿 폭에서는 생성 버튼이 잘리지 않도록 남은 폭만큼 줄어든다.
                    className="bg-container-neutral w-[492px] min-w-0 shrink"
                  />
                  <Button
                    variant="primary"
                    size="lg"
                    className="shrink-0"
                    onClick={() => openCreate(activeFilter)}
                  >
                    <Icon src={AdminPlusIcon} size={20} className="text-text-inverse mr-100" />
                    {activeFilter === 'SESSION' ? '세션 생성' : '일정 생성'}
                  </Button>
                </div>

                {/* 탭을 바꾸면 목록 영역만 다시 마운트해 페이드로 들어오게 한다. */}
                <div
                  key={activeFilter}
                  className={cn('flex min-h-0 flex-1 flex-col', tabContentMotion)}
                >
                  {activeFilter === 'SESSION' ? (
                    isSessionLoading ? (
                      <ScheduleListSkeleton />
                    ) : isSessionError ? (
                      <div className="flex h-[188px] flex-col items-center justify-center gap-300">
                        <p className="typo-body2 text-text-alternative">
                          세션을 불러오지 못했습니다.
                        </p>
                        <Button variant="secondary" size="md" onClick={() => refetchSessions()}>
                          다시 시도
                        </Button>
                      </div>
                    ) : (
                      <SessionScheduleList
                        className={sessionGroups.length > 0 ? 'min-h-0 flex-1' : undefined}
                        sessions={sessionGroups}
                        searchValue={searchValue}
                        onEditGroup={handleEditGroup}
                        onEditSession={handleEditSession}
                      />
                    )
                  ) : isEventLoading ? (
                    <ScheduleListSkeleton />
                  ) : isEventError ? (
                    <div className="flex h-[188px] flex-col items-center justify-center gap-300">
                      <p className="typo-body2 text-text-alternative">
                        일정을 불러오지 못했습니다.
                      </p>
                      <Button variant="secondary" size="md" onClick={() => refetchEvents()}>
                        다시 시도
                      </Button>
                    </div>
                  ) : (
                    <ScheduleList
                      className={sortedSchedules.length > 0 ? 'min-h-0 flex-1' : undefined}
                      schedules={sortedSchedules}
                      onEdit={handleEditSchedule}
                      onDelete={handleDelete}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <CreateScheduleModal
          open={isCreateOpen && !isCreatingInPage}
          onOpenChange={setIsCreateOpen}
          cardinalNumber={createCardinalNumber}
          activeTab={createType}
        />

        {!isEditingInPage && editTarget?.type === 'EVENT' && (
          <EditScheduleModal
            key={editTarget.id}
            open
            onOpenChange={(open) => {
              if (!open) setEditTarget(null);
            }}
            schedule={editTarget}
            onDelete={handleDelete}
          />
        )}

        {!isEditingInPage &&
          editSessionTarget !== null &&
          (() => {
            const t = editSessionTarget.target;
            const key = 'sessions' in t ? (t.sessions[0]?.id ?? t.groupId) : t.id;
            return (
              <EditSessionModal
                key={key}
                open
                onOpenChange={(open) => {
                  if (!open) setEditSessionTarget(null);
                }}
                target={t}
                parentGroup={editSessionTarget.parentGroup}
              />
            );
          })()}
      </AdminPageContainer>

      {forceConfirmDialog}
    </>
  );
}

export { ScheduleOverviewContent };
