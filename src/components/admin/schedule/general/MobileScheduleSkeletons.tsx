import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarMobileGridSkeleton } from '@/components/calendar/skeleton/CalendarMobileGridSkeleton';

const DAY_ITEM_COUNT = 2;
const EVENT_ITEM_COUNT = 4;
const SESSION_CARD_COUNT = 3;

/** 날짜 열 없는 일정 항목 목록. 날짜별 일정과 검색 결과에 사용 */
function MobileDayScheduleItemsSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex flex-col gap-300', className)} {...props}>
      {Array.from({ length: DAY_ITEM_COUNT }, (_, i) => (
        <div key={i} className="flex w-full flex-col gap-200 px-200 py-300">
          <Skeleton className="h-5 w-32" />
          <div className="flex gap-100">
            <Skeleton className="h-6 w-16 rounded-sm" />
            <Skeleton className="h-6 w-24 rounded-sm" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 일정 관리 모바일의 달력과 날짜별 일정 목록 */
function MobileScheduleCalendarSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex flex-col gap-500', className)} {...props}>
      <CalendarMobileGridSkeleton />
      <div className="bg-button-neutral h-px w-full shrink-0" />
      <div className="flex flex-col">
        <div className="flex items-center gap-200 py-300">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-12" />
        </div>
        <MobileDayScheduleItemsSkeleton />
      </div>
    </div>
  );
}

/** 모아보기 일반 일정의 행 목록. 테두리와 "일정 내용" 제목은 바깥 카드가 표시 */
function MobileScheduleItemsSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={className} {...props}>
      {Array.from({ length: EVENT_ITEM_COUNT }, (_, i) => (
        <div key={i} className="border-line flex gap-300 border-b p-400 last:border-b-0">
          <div className="flex w-12 shrink-0 flex-col items-center gap-100">
            <Skeleton className="size-7" />
            <Skeleton className="h-4 w-5" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-200">
            <div className="flex items-center justify-between gap-200">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-6 w-14 rounded-sm" />
            </div>
            <Skeleton className="h-6 w-40 rounded-sm" />
            <div className="flex justify-end gap-200">
              <Skeleton className="h-8 w-12 rounded-sm" />
              <Skeleton className="h-8 w-12 rounded-sm" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 모아보기 세션 탭의 카드 목록 */
function MobileSessionCardsSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex flex-col gap-300', className)} {...props}>
      {Array.from({ length: SESSION_CARD_COUNT }, (_, i) => (
        <div
          key={i}
          className="border-line bg-container-neutral flex flex-col gap-300 rounded-lg border p-400"
        >
          <div className="flex items-start justify-between gap-400">
            <div className="flex flex-col gap-100">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-5 w-40" />
            </div>
            <Skeleton className="h-6 w-14 rounded-sm" />
          </div>
          <div className="bg-background grid grid-cols-2 gap-300 rounded-md p-300">
            {Array.from({ length: 2 }, (_, j) => (
              <div key={j} className="flex flex-col gap-100">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 하단 고정 바 자리. 실제 바와 같은 여백 사용 */
function BottomBarSkeleton({ buttonCount }: { buttonCount: number }) {
  return (
    <div
      className="bg-container-neutral flex shrink-0 gap-[10px] px-450 pt-300"
      style={{ paddingBottom: 'max(40px, env(safe-area-inset-bottom, 40px))' }}
    >
      {Array.from({ length: buttonCount }, (_, i) => (
        <Skeleton key={i} className="h-12 flex-1 rounded-sm" />
      ))}
    </div>
  );
}

/** 일정 관리 첫 진입 시 모바일 화면 */
function MobileScheduleManagementSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex h-full flex-col overflow-hidden bg-neutral-300', className)}>
      <div className="flex min-h-0 flex-1 flex-col gap-500 overflow-hidden px-450 pt-400">
        <div className="flex flex-col gap-400">
          <div className="flex items-center justify-between">
            <Skeleton className="size-6" />
            <Skeleton className="size-6" />
          </div>
          <div className="flex flex-col gap-300">
            <div className="flex items-center justify-between">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-9 w-20" />
            </div>
            <Skeleton className="h-700 w-36" />
          </div>
        </div>
        <MobileScheduleCalendarSkeleton />
      </div>
      <BottomBarSkeleton buttonCount={2} />
    </div>
  );
}

/** 일정 모아보기 첫 진입 시 모바일 화면. 처음 열리는 탭인 일반 일정 기준 */
function MobileScheduleOverviewSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('bg-container-neutral flex h-full flex-col overflow-hidden pt-300', className)}
    >
      <div className="flex h-10 shrink-0 items-center justify-between px-450">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="shrink-0 px-450 py-200">
        <Skeleton className="h-[54px] w-full" />
      </div>
      <div className="flex shrink-0 justify-center py-300">
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-450 pt-200">
        <div className="border-line overflow-clip rounded-lg border">
          <div className="bg-container-neutral-interaction h-12" />
          <MobileScheduleItemsSkeleton />
        </div>
      </div>
      <BottomBarSkeleton buttonCount={1} />
    </div>
  );
}

export {
  MobileDayScheduleItemsSkeleton,
  MobileScheduleCalendarSkeleton,
  MobileScheduleItemsSkeleton,
  MobileScheduleManagementSkeleton,
  MobileScheduleOverviewSkeleton,
  MobileSessionCardsSkeleton,
};
