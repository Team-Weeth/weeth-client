import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui/skeleton';

const COLUMNS = 7;
/** `buildCalendarCells`가 항상 6주를 만들어 실제 달력과 같은 줄 수 */
const ROWS = 6;

/** `CalendarGrid`와 높이·테두리를 맞춰 로딩이 끝날 때 배치가 움직이지 않게 하는 스켈레톤 */
function ScheduleCalendarGridSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'border-line bg-container-neutral flex h-[636px] flex-col overflow-hidden rounded-[15px] border shadow-sm',
        className,
      )}
      {...props}
    >
      <div className="border-line grid shrink-0 grid-cols-7 border-b">
        {Array.from({ length: COLUMNS }, (_, i) => (
          <div key={i} className="flex h-[33px] items-center justify-center">
            <Skeleton className="size-4" />
          </div>
        ))}
      </div>
      <div className="grid flex-1 auto-rows-fr grid-cols-7">
        {Array.from({ length: ROWS * COLUMNS }, (_, i) => (
          <div
            key={i}
            className={cn(
              'flex flex-col items-end gap-100 pt-300 pr-200 pl-[6px]',
              i < (ROWS - 1) * COLUMNS && 'border-line border-b',
              i % COLUMNS < COLUMNS - 1 && 'border-line border-r',
            )}
          >
            <Skeleton className="size-5 shrink-0 rounded-full" />
            {i % 3 === 0 && <Skeleton className="h-5 w-full rounded-[5px]" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export { ScheduleCalendarGridSkeleton };
