import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui/skeleton';

/** `ScheduleDetailContent`의 주최·참석자·설명 행 자리 */
function ScheduleDetailRowsSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex flex-col gap-[14px]', className)} {...props}>
      <div className="flex items-center gap-300">
        <Skeleton className="h-4 w-[56px] shrink-0" />
        <Skeleton className="size-7 shrink-0 rounded-full" />
        <Skeleton className="h-4 w-16" />
      </div>
      <div className="flex items-center gap-300">
        <Skeleton className="h-4 w-[56px] shrink-0" />
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
      <div className="flex items-center gap-300">
        <Skeleton className="h-4 w-[56px] shrink-0" />
        <Skeleton className="h-4 flex-1" />
      </div>
    </div>
  );
}

export { ScheduleDetailRowsSkeleton };
