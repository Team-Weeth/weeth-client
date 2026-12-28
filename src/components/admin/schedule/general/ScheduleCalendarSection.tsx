'use client';

import Link from 'next/link';
import { cn } from '@/lib/cn';
import { DropdownMenu } from 'radix-ui';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { CalendarGrid } from '@/components/admin/schedule/calendar/CalendarGrid';
import { CalendarMini } from '@/components/admin/schedule/calendar/CalendarMini';
import { CalendarNoSearchResult } from '@/components/admin/schedule/calendar/CalendarNoSearchResult';
import { CalendarUpcomingPanel } from '@/components/admin/schedule/calendar/CalendarUpcomingPanel';
import { ScheduleCalendarGridSkeleton } from '@/components/admin/schedule/calendar/ScheduleCalendarGridSkeleton';
import { MonthNavigator } from '@/components/admin/schedule/general/MonthNavigator';
import { ScheduleLoadError } from '@/components/admin/schedule/general/ScheduleLoadError';
import { useHasChanged } from '@/hooks/useHasChanged';
import AdminPlusIcon from '@/assets/icons/admin/ic_admin_plus.svg';
import ArrowRightIcon from '@/assets/icons/arrow_right.svg';
import { tourTarget } from '@/tours/target';
import { ADMIN_SCHEDULE_TARGETS } from '@/tours/definitions/admin-schedule';
import type { ScheduleType } from '@/types/admin/schedule';
import type { ScheduleDetail } from '@/types/calendar';

interface ScheduleCalendarSectionProps {
  year: number;
  month: number;
  /** 검색어로 걸러진 일정 */
  calendarSchedules: ScheduleDetail[];
  isSearching: boolean;
  selectedDate: string | null;
  eventDates: Date[];
  upcomingSchedules: ScheduleDetail[];
  isUpcomingPending: boolean;
  isUpcomingError: boolean;
  onRetryUpcoming: () => void;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  clubId: string | null;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToToday: () => void;
  onToggleDate: (dateStr: string) => void;
  onCrossMonthDateClick: (dateStr: string, year: number, month: number) => void;
  onScheduleClick: (schedule: ScheduleDetail) => void;
  onCreateSchedule: (tab: ScheduleType) => void;
}

function ScheduleCalendarSection({
  year,
  month,
  calendarSchedules,
  isSearching,
  selectedDate,
  eventDates,
  upcomingSchedules,
  isUpcomingPending,
  isUpcomingError,
  onRetryUpcoming,
  isPending,
  isError,
  onRetry,
  clubId,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
  onToggleDate,
  onCrossMonthDateClick,
  onScheduleClick,
  onCreateSchedule,
}: ScheduleCalendarSectionProps) {
  const hasMonthChanged = useHasChanged(`${year}-${month}`);

  return (
    /* desktop: 2-col grid — MonthNav in [1,1], CalendarGrid in [2,1], side panel in [2,2] */
    <div className="desktop:grid desktop:[grid-template-columns:minmax(0,1fr)_auto] desktop:gap-x-400 desktop:gap-y-300 flex min-w-0 flex-col gap-300">
      {/* Month nav row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-500">
          <MonthNavigator year={year} month={month} onPrev={onPrevMonth} onNext={onNextMonth} />
          <button
            type="button"
            onClick={onGoToToday}
            className="border-line typo-caption1 text-text-normal flex cursor-pointer items-center justify-center rounded-full border px-300 py-200 transition-colors hover:border-neutral-500"
          >
            오늘
          </button>
        </div>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              variant="primary"
              size="md"
              {...tourTarget(ADMIN_SCHEDULE_TARGETS.createButton)}
            >
              <Icon src={AdminPlusIcon} size={20} className="text-text-inverse mr-1" />
              일정 생성
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 border-line bg-background z-20 flex flex-col items-start gap-200 rounded-lg border p-400 shadow-[0_10px_40px_0_rgba(0,0,0,0.40)] duration-150 motion-reduce:animate-none!"
            >
              <DropdownMenu.Item asChild>
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-[186px]"
                  onClick={() => onCreateSchedule('EVENT')}
                >
                  일반 일정
                </Button>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild>
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-[186px]"
                  onClick={() => onCreateSchedule('SESSION')}
                >
                  세션
                </Button>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* 일정 모아보기 (mobile) */}
      <Link
        href={`/${clubId}/admin/schedule/overview?year=${year}&month=${month}`}
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'md' }),
          'tablet:hidden gap-100',
        )}
      >
        일정 모아보기
        <Icon src={ArrowRightIcon} size={10} />
      </Link>

      {/* Calendar grid */}
      {isPending ? (
        <ScheduleCalendarGridSkeleton
          role="status"
          aria-label="일정을 불러오는 중"
          className="desktop:col-start-1 desktop:row-start-2 min-w-0"
        />
      ) : isError ? (
        <ScheduleLoadError
          onRetry={onRetry}
          className="border-line bg-container-neutral desktop:col-start-1 desktop:row-start-2 h-[636px] min-w-0 rounded-[15px] border shadow-sm"
        />
      ) : (
        <div className="desktop:col-start-1 desktop:row-start-2 relative min-w-0">
          <CalendarGrid
            year={year}
            month={month}
            schedules={calendarSchedules}
            selectedDate={selectedDate}
            onSelectDate={onToggleDate}
            onCrossMonthDateClick={onCrossMonthDateClick}
            fadeOnMonthChange={hasMonthChanged}
            onScheduleClick={onScheduleClick}
            {...tourTarget(ADMIN_SCHEDULE_TARGETS.calendar)}
          />
          <CalendarNoSearchResult visible={isSearching && calendarSchedules.length === 0} />
        </div>
      )}

      {/* Desktop side panel */}
      <div className="tablet:flex desktop:col-start-2 desktop:row-start-2 desktop:max-h-[638px] desktop:self-start hidden flex-col items-start gap-500 self-stretch rounded-lg bg-neutral-200 p-500">
        <Link
          href={`/${clubId}/admin/schedule/overview?year=${year}&month=${month}`}
          className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'w-full gap-100')}
          {...tourTarget(ADMIN_SCHEDULE_TARGETS.overviewLink)}
        >
          일정 모아보기
          <Icon src={ArrowRightIcon} size={10} />
        </Link>

        <CalendarMini
          year={year}
          month={month}
          selectedDate={selectedDate}
          eventDates={eventDates}
          onPrevMonth={onPrevMonth}
          onNextMonth={onNextMonth}
          onToggleDate={onToggleDate}
          onCrossMonthDateClick={onCrossMonthDateClick}
          fadeOnMonthChange={hasMonthChanged}
          className="desktop:flex hidden"
        />

        <CalendarUpcomingPanel
          schedules={upcomingSchedules}
          isPending={isUpcomingPending}
          isError={isUpcomingError}
          isSearching={isSearching}
          // 달력도 실패했으면 달력의 [다시 시도]가 함께 재조회하므로 버튼을 중복 표시하지 않음
          onRetry={isError ? undefined : onRetryUpcoming}
          onScheduleClick={onScheduleClick}
          // 열 너비가 내용에 맞춰지므로(auto), 긴 제목이 열을 넓히지 않게 너비 계산에서 제외
          className="contain-inline-size"
        />
      </div>
    </div>
  );
}

export { ScheduleCalendarSection, type ScheduleCalendarSectionProps };
