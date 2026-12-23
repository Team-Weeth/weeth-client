import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_UPCOMING_SCHEDULES } from '@/constants/admin/schedule.constants';

/** `CalendarUpcomingPanel`의 일정 항목 자리 */
function UpcomingScheduleListSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex w-full flex-col gap-[6px]', className)} {...props}>
      {Array.from({ length: MAX_UPCOMING_SCHEDULES }, (_, i) => (
        <div key={i} className="flex w-full items-center gap-[7px] py-200 pr-200 pl-[6px]">
          <div className="flex w-700 shrink-0 flex-col items-center gap-100">
            <Skeleton className="h-5 w-6" />
            <Skeleton className="h-4 w-7" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-200">
            <Skeleton className="h-5 w-3/4" />
            <div className="flex gap-100">
              <Skeleton className="h-6 w-14 rounded-sm" />
              <Skeleton className="h-6 w-[70px] rounded-sm" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export { UpcomingScheduleListSkeleton };
