'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { CardinalDropdown } from '@/components/common/CardinalDropdown';
import { MonthNavigator } from '@/components/admin/schedule/general/MonthNavigator';
import { MobileScheduleEditPage } from '@/components/admin/schedule/general/MobileScheduleEditPage';
import { MobileScheduleItem } from '@/components/admin/schedule/general/MobileScheduleItem';
import { MobileSessionEditPage } from '@/components/admin/schedule/general/MobileSessionEditPage';
import { MobileSessionGroupCard } from '@/components/admin/schedule/general/MobileSessionGroupCard';
import {
  MobileScheduleItemsSkeleton,
  MobileSessionCardsSkeleton,
} from '@/components/admin/schedule/general/MobileScheduleSkeletons';
import { ScheduleCount } from '@/components/admin/schedule/general/ScheduleCount';
import AdminBackIcon from '@/assets/icons/admin/ic_admin_back.svg';
import AdminPlusIcon from '@/assets/icons/admin/ic_admin_plus.svg';
import AdminSearchSmallIcon from '@/assets/icons/admin/ic_admin_search_small.svg';
import AdminDeleteIcon from '@/assets/icons/admin/ic_admin_delete.svg';
import InfoCircleIcon from '@/assets/icons/info_circle.svg';
import SearchIcon from '@/assets/icons/search.svg';
import { ADMIN_DEFAULT_TYPO } from '@/constants/admin/typography.constants';
import { NO_SEARCH_RESULT_MESSAGE } from '@/constants/admin/schedule.constants';
import { formatShortYearMonth } from '@/utils/admin/scheduleUtils';
import { resolveSessionEditContext } from '@/utils/admin/scheduleFormUtils';
import { tourTarget } from '@/tours/target';
import { ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS } from '@/tours/definitions/admin-schedule-overview-mobile';
import { matchesSearch } from '@/utils/shared/matchesSearch';
import type { Cardinal } from '@/types/admin/cardinal';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

const FILTER_CHIPS: { key: ScheduleType; label: string }[] = [
  { key: 'EVENT', label: '일반 일정' },
  { key: 'SESSION', label: '세션' },
];

/**
 * 검색 바가 열린 이유. 검색 아이콘을 누른 경우에만 입력에 포커스를 줘서 키보드를 올리고,
 * 목록 스크롤로 자동으로 펼친 경우에는 키보드를 올리지 않는다.
 */
type SearchMode = 'closed' | 'icon' | 'scroll';

const HEADER_SWAP_MOTION = 'animate-in fade-in duration-150 ease-out motion-reduce:animate-none';
const TAB_CONTENT_MOTION = 'animate-in fade-in duration-200 ease-out motion-reduce:animate-none';

function ListError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex h-[188px] flex-col items-center justify-center gap-300">
      <p className="typo-body2 text-text-alternative">{message}</p>
      <Button variant="secondary" size="md" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}

function EmptyMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[188px] items-center justify-center">
      <p className="typo-sub1 text-text-alternative text-center">{children}</p>
    </div>
  );
}

interface MobileSessionCardListProps {
  emptyMessage: string;
  sessions: AdminSessionGroup[];
  collapsedGroups: ReadonlySet<number | null>;
  onToggleGroup: (groupId: number | null) => void;
  onEditGroup: (group: AdminSessionGroup) => void;
  onEditSession: (session: AdminSession) => void;
}

/** 데스크톱 표(SessionScheduleList)와 같이 반복 세션은 처음에 펼친 상태로 보여준다. */
function MobileSessionCardList({
  emptyMessage,
  sessions,
  collapsedGroups,
  onToggleGroup,
  onEditGroup,
  onEditSession,
}: MobileSessionCardListProps) {
  if (sessions.length === 0) return <EmptyMessage>{emptyMessage}</EmptyMessage>;

  return (
    <div className="flex flex-col gap-300">
      {sessions.map((group, index) => (
        <MobileSessionGroupCard
          // 반복 그룹 id와 단일 세션 id는 서로 다른 번호 체계라 같은 숫자가 나올 수 있어 접두사로 구분한다.
          key={
            group.groupId !== null
              ? `group-${group.groupId}`
              : `single-${group.sessions[0]?.id ?? index}`
          }
          group={group}
          expanded={!collapsedGroups.has(group.groupId)}
          onToggle={() => onToggleGroup(group.groupId)}
          onEditGroup={onEditGroup}
          onEditSession={onEditSession}
        />
      ))}
    </div>
  );
}

interface MobileScheduleOverviewProps {
  className?: string;
  year: number;
  month: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  cardinals: Cardinal[];
  activeCardinal?: Cardinal;
  onCardinalSelect: (id: number) => void;
  onCardinalSelectAll: () => void;
  activeFilter: ScheduleType;
  onFilterChange: (filter: ScheduleType) => void;
  chipCounts: Record<ScheduleType, number>;
  searchValue: string;
  onSearchValueChange: (value: string) => void;
  schedules: Schedule[];
  isEventLoading: boolean;
  isEventError: boolean;
  onRetryEvents: () => void;
  sessionGroups: AdminSessionGroup[];
  isSessionLoading: boolean;
  isSessionError: boolean;
  onRetrySessions: () => void;
  /** 접은 반복 그룹. 나머지는 펼친 상태로 표시 */
  collapsedGroups: ReadonlySet<number | null>;
  onToggleGroup: (groupId: number | null) => void;
  onEditSchedule: (schedule: Schedule) => void;
  onDeleteSchedule: (schedule: Schedule) => void;
  onEditGroup: (group: AdminSessionGroup) => void;
  onEditSession: (session: AdminSession) => void;
  onCreate: (type: ScheduleType) => void;
  /** 생성 페이지. 있으면 목록 대신 표시 */
  createPage?: React.ReactNode;
  /** 수정 중인 일반 일정. 있으면 목록 대신 수정 페이지를 보여준다. */
  editSchedule: Schedule | null;
  /** 수정 중인 세션(그룹 또는 회차). 있으면 목록 대신 수정 페이지를 보여준다. */
  editSession: { target: AdminSession | AdminSessionGroup; parentGroup?: AdminSessionGroup } | null;
  onCloseEdit: () => void;
}

/**
 * 일정 모아보기 모바일(태블릿 미만) 화면. 데이터·모달은 ScheduleOverviewContent가 데스크톱과 공유하고,
 * 이 컴포넌트는 레이아웃과 검색 바 열림 상태만 관리한다.
 *
 * 화면 높이에 고정한다. 일반 일정 표는 내용만큼만 차지하다가 남은 높이를 넘으면 표 안에서만 스크롤하며,
 * 세션 탭은 카드 목록 영역만 스크롤한다. 생성 버튼 바는 항상 하단에 있다.
 */
function MobileScheduleOverview({
  className,
  year,
  month,
  onPrevMonth,
  onNextMonth,
  cardinals,
  activeCardinal,
  onCardinalSelect,
  onCardinalSelectAll,
  activeFilter,
  onFilterChange,
  chipCounts,
  searchValue,
  onSearchValueChange,
  schedules,
  isEventLoading,
  isEventError,
  onRetryEvents,
  sessionGroups,
  isSessionLoading,
  isSessionError,
  onRetrySessions,
  collapsedGroups,
  onToggleGroup,
  onEditSchedule,
  onDeleteSchedule,
  onEditGroup,
  onEditSession,
  onCreate,
  createPage,
  editSchedule,
  editSession,
  onCloseEdit,
}: MobileScheduleOverviewProps) {
  const router = useRouter();
  const [searchMode, setSearchMode] = useState<SearchMode>('closed');
  // 첫 렌더에는 등장 애니메이션을 걸지 않고, 사용자가 바꾼 뒤부터 건다.
  const [hasToggledSearch, setHasToggledSearch] = useState(false);
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);
  const isSessionTab = activeFilter === 'SESSION';
  const activeIndex = FILTER_CHIPS.findIndex((c) => c.key === activeFilter);

  const changeSearchMode = (mode: SearchMode) => {
    setHasToggledSearch(true);
    setSearchMode(mode);
  };

  const handleFilterChange = (filter: ScheduleType) => {
    if (filter === activeFilter) return;
    setHasSwitchedTab(true);
    onFilterChange(filter);
  };

  const query = searchValue.trim();
  const filteredSessions = sessionGroups.filter((g) => matchesSearch(g.title, query));

  const closeSearch = () => {
    onSearchValueChange('');
    changeSearchMode('closed');
  };

  // 일반 일정 표를 스크롤하기 시작하면 상단 검색 바를 펼친다.
  const handleEventListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (searchMode === 'closed' && e.currentTarget.scrollTop > 0) changeSearchMode('scroll');
  };

  const searchLabel = isSessionTab ? '세션 검색' : '일정 검색';

  // 생성·수정 페이지는 목록과 같은 자리에 띄우고, 목록은 언마운트하지 않고 hidden으로 숨김
  // 돌아왔을 때 검색·탭뿐 아니라 회차 펼침 상태와 목록 스크롤 위치까지 유지하기 위함
  // `className`(`tablet:hidden`)은 목록에만 적용. 저장 중 폭이 넓어져도 요청이 끝날 때까지 페이지를 유지
  const sessionEditContext = editSession
    ? resolveSessionEditContext(editSession.target, editSession.parentGroup)
    : null;
  const editPage = editSchedule ? (
    <MobileScheduleEditPage
      key={editSchedule.id}
      schedule={editSchedule}
      onClose={onCloseEdit}
      onDelete={onDeleteSchedule}
    />
  ) : sessionEditContext && sessionEditContext.sessionId !== null ? (
    <MobileSessionEditPage
      key={sessionEditContext.sessionId}
      sessionId={sessionEditContext.sessionId}
      isRecurring={sessionEditContext.isRecurring}
      isChildOfRecurringGroup={sessionEditContext.isChildOfRecurringGroup}
      groupId={sessionEditContext.groupId}
      recurrenceType={sessionEditContext.recurrenceType}
      canChangeRecurrenceType={sessionEditContext.canChangeRecurrenceType}
      onClose={onCloseEdit}
    />
  ) : null;
  const formPage = createPage ?? editPage;

  return (
    <>
      {formPage}
      {/* 위쪽 12px: 어드민 상단 바와 페이지 내비게이션 사이 여백 (시안 외 추가, 사용자 요청) */}
      <div
        hidden={formPage !== null}
        className={cn(
          'bg-container-neutral flex h-full flex-col overflow-hidden pt-300',
          className,
        )}
      >
        {/* Page navigation — Figma PageNavigation_v4: 높이 40, padding 4/8, column, gap 4 (일반·검색 상태 공통) */}
        <div className="flex h-10 shrink-0 flex-col items-start gap-100 self-stretch px-200 py-100">
          {searchMode !== 'closed' ? (
            // 검색 바는 x 18(컨테이너 8 + 10), 높이 36이라 컨테이너 아래 padding 4 위로 겹친다 (Figma 16136:103624).
            <div
              key="search"
              className={cn(
                'flex w-full items-center gap-400 px-[10px]',
                hasToggledSearch && HEADER_SWAP_MOTION,
              )}
            >
              <div className="border-line flex h-9 min-w-0 flex-1 items-center rounded-[10px] border bg-neutral-200 px-[11px]">
                <Icon
                  src={AdminSearchSmallIcon}
                  size={16}
                  className="text-icon-alternative shrink-0"
                />
                <input
                  autoFocus={searchMode === 'icon'}
                  type="text"
                  aria-label={searchLabel}
                  value={searchValue}
                  onChange={(e) => onSearchValueChange(e.target.value)}
                  placeholder="검색어를 입력하세요"
                  className="typo-body2 text-text-normal placeholder:text-text-disabled min-w-0 flex-1 bg-transparent pl-200 focus:outline-none"
                />
                {searchValue && (
                  <button
                    type="button"
                    aria-label="검색어 지우기"
                    className="text-icon-alternative ml-100 flex size-[18px] shrink-0 cursor-pointer items-center justify-center"
                    onClick={() => onSearchValueChange('')}
                  >
                    <Icon src={AdminDeleteIcon} size={14} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={closeSearch}
                className="typo-body1 text-text-alternative active:text-text-strong shrink-0 cursor-pointer"
              >
                취소
              </button>
            </div>
          ) : (
            <div
              key="nav"
              className={cn(
                'flex h-8 w-full items-center justify-between',
                hasToggledSearch && HEADER_SWAP_MOTION,
              )}
            >
              <div className="flex min-w-0 items-center">
                <button
                  type="button"
                  aria-label="뒤로 가기"
                  className="flex size-8 cursor-pointer items-center justify-center"
                  onClick={() => router.back()}
                >
                  <Icon src={AdminBackIcon} size={24} className="text-icon-normal" />
                </button>
                {/* 디자인은 default Sub1(18px). 어드민 영역의 typo-sub1은 16px이다. */}
                <h1 className={cn(ADMIN_DEFAULT_TYPO.sub1, 'text-text-normal truncate')}>
                  일정 모아보기
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-200">
                <button
                  type="button"
                  aria-label="검색"
                  className="flex size-8 cursor-pointer items-center justify-center"
                  onClick={() => changeSearchMode('icon')}
                  {...tourTarget(ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS.search)}
                >
                  <Icon src={SearchIcon} size={21} className="text-icon-normal" />
                </button>
                <CardinalDropdown
                  cardinals={cardinals}
                  activeCardinal={activeCardinal}
                  onSelect={onCardinalSelect}
                  onSelectAll={onCardinalSelectAll}
                  // 높이는 내비게이션 줄(32px), 오른쪽 끝은 아래 탭·목록(화면 여백 18px)에 맞춤
                  className="mr-[10px] h-8 px-300 py-0"
                />
              </div>
            </div>
          )}
        </div>

        {/* Filter chips */}
        <div className="shrink-0 px-450 py-200">
          <div
            role="tablist"
            aria-label="일정 유형"
            {...tourTarget(ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS.typeTabs)}
            className="bg-background relative flex gap-[5px] rounded-md p-[5px]"
          >
            {/* PC 뷰처럼 선택 배경 하나가 옆 탭으로 미끄러진다. 두 탭 너비가 같아 transform으로 옮긴다. */}
            <span
              aria-hidden
              data-testid="filter-indicator"
              style={{
                transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 5}px))`,
              }}
              className="border-line bg-container-floating absolute inset-y-[5px] left-[5px] w-[calc((100%-15px)/2)] rounded-[10px] border transition-transform duration-200 ease-out motion-reduce:transition-none"
            />
            {FILTER_CHIPS.map(({ key, label }) => {
              const isActive = activeFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleFilterChange(key)}
                  className={cn(
                    // Figma 테두리는 안쪽에 그려지므로 세로 여백을 1px 줄여 높이 44px를 맞춘다. 테두리는 투명하게 남겨 높이를 유지한다.
                    'typo-button2 relative flex-1 cursor-pointer rounded-[10px] border border-transparent px-400 py-[11px] transition-colors duration-200 motion-reduce:transition-none',
                    isActive ? 'text-text-on-floating' : 'text-text-alternative',
                  )}
                >
                  {label} {/* 두 탭의 개수 모두 일반 일정 조회 응답에 포함 */}
                  <ScheduleCount
                    count={chipCounts[key]}
                    isPending={isEventLoading}
                    isError={isEventError}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <MonthNavigator
          year={year}
          month={month}
          onPrev={onPrevMonth}
          onNext={onNextMonth}
          formatLabel={formatShortYearMonth}
          className="shrink-0 py-300"
        />

        {/* Content — 탭을 바꾸면 들어오는 내용만 페이드한다 (PC 뷰와 같음) */}
        {isSessionTab ? (
          <div
            key="SESSION"
            className={cn(
              'flex min-h-0 flex-1 flex-col gap-300 overflow-y-auto overscroll-contain px-450 pt-200 pb-600',
              hasSwitchedTab && TAB_CONTENT_MOTION,
            )}
          >
            <div className="bg-background flex shrink-0 items-start gap-200 rounded-md px-300 py-400">
              <Icon src={InfoCircleIcon} size={20} className="text-icon-alternative shrink-0" />
              <p className="typo-caption2 text-text-normal">
                세션은 출석을 진행할 동아리의 공식 모임입니다.
                <br />
                출석 확인 및 수정은 출석 관리에서 진행해주세요.
              </p>
            </div>
            {isSessionLoading ? (
              <MobileSessionCardsSkeleton role="status" aria-label="세션을 불러오는 중" />
            ) : isSessionError ? (
              <ListError message="세션을 불러오지 못했습니다." onRetry={onRetrySessions} />
            ) : (
              <MobileSessionCardList
                emptyMessage={query ? NO_SEARCH_RESULT_MESSAGE : '아직 등록된 세션이 없어요'}
                sessions={filteredSessions}
                collapsedGroups={collapsedGroups}
                onToggleGroup={onToggleGroup}
                onEditGroup={onEditGroup}
                onEditSession={onEditSession}
              />
            )}
          </div>
        ) : (
          // 표 아래 30px 여백은 시안 고정값이다 (spacing 토큰에 30px 없음).
          <div
            key="EVENT"
            className={cn(
              'flex min-h-0 flex-1 flex-col px-450 pt-200 pb-[30px]',
              hasSwitchedTab && TAB_CONTENT_MOTION,
            )}
          >
            <div className="border-line bg-container-neutral flex min-h-0 flex-col overflow-clip rounded-lg border">
              <div className="bg-container-neutral-interaction typo-sub3 text-text-alternative shrink-0 px-400 py-300">
                일정 내용
              </div>
              <div
                data-testid="event-list-scroller"
                className="min-h-0 overflow-y-auto overscroll-contain"
                onScroll={handleEventListScroll}
              >
                {isEventLoading ? (
                  <MobileScheduleItemsSkeleton role="status" aria-label="일정을 불러오는 중" />
                ) : isEventError ? (
                  <ListError message="일정을 불러오지 못했습니다." onRetry={onRetryEvents} />
                ) : schedules.length === 0 ? (
                  <EmptyMessage>
                    {query ? NO_SEARCH_RESULT_MESSAGE : '아직 등록된 일정이 없어요'}
                  </EmptyMessage>
                ) : (
                  schedules.map((schedule, index) => (
                    <MobileScheduleItem
                      key={schedule.id}
                      schedule={schedule}
                      isLast={index === schedules.length - 1}
                      onEdit={() => onEditSchedule(schedule)}
                      onDelete={() => onDeleteSchedule(schedule)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Create bar */}
        <div
          className="bg-container-neutral shrink-0 px-450 pt-300"
          style={{ paddingBottom: 'max(40px, env(safe-area-inset-bottom, 40px))' }}
        >
          <Button
            variant="primary"
            size="lg"
            className={cn(ADMIN_DEFAULT_TYPO.button1, 'w-full gap-100')}
            onClick={() => onCreate(activeFilter)}
          >
            <Icon src={AdminPlusIcon} size={20} className="text-text-inverse" />
            {isSessionTab ? '세션 생성' : '일정 생성'}
          </Button>
        </div>
      </div>
    </>
  );
}

export { MobileScheduleOverview, type MobileScheduleOverviewProps };
