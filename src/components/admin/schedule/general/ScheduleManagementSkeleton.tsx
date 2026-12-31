import { Skeleton } from '@/components/ui/skeleton';
import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { ScheduleCalendarGridSkeleton } from '@/components/admin/schedule/calendar/ScheduleCalendarGridSkeleton';
import { UpcomingScheduleListSkeleton } from '@/components/admin/schedule/calendar/UpcomingScheduleListSkeleton';
import { MobileScheduleManagementSkeleton } from '@/components/admin/schedule/general/MobileScheduleSkeletons';

function ScheduleManagementSkeleton() {
  return (
    <>
      <MobileScheduleManagementSkeleton className="tablet:hidden" />

      <AdminPageContainer className="tablet:flex hidden">
        <div className="flex min-w-0 flex-col p-700">
          {/* Header row */}
          <div className="mb-500 flex items-center justify-between gap-600">
            <Skeleton className="h-9 w-32" />
            <div className="flex max-w-[396px] min-w-0 flex-1 items-center gap-300">
              <Skeleton className="h-10 min-w-0 flex-1 rounded-sm" />
              <Skeleton className="h-10 w-[134px] shrink-0 rounded-sm" />
            </div>
          </div>

          <div className="flex flex-col gap-[22px]">
            {/* Filter chips */}
            <div className="flex items-center gap-[5px]">
              <Skeleton className="h-9 w-20 rounded-[10px]" />
              <Skeleton className="h-9 w-24 rounded-[10px]" />
              <Skeleton className="h-9 w-20 rounded-[10px]" />
            </div>

            <div className="desktop:grid desktop:[grid-template-columns:minmax(0,1fr)_auto] desktop:gap-x-400 desktop:gap-y-300 flex min-w-0 flex-col gap-300">
              {/* Month nav row */}
              <div className="flex items-center justify-between">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-10 w-28 rounded-sm" />
              </div>

              <ScheduleCalendarGridSkeleton className="desktop:col-start-1 desktop:row-start-2 min-w-0" />

              {/* Side panel */}
              <div className="desktop:col-start-2 desktop:row-start-2 desktop:w-[313px] desktop:self-start flex flex-col gap-500 rounded-lg bg-neutral-200 p-500">
                <Skeleton className="h-10 w-full rounded-sm" />
                <Skeleton className="desktop:block hidden h-[280px] w-full" />
                <div className="border-line bg-container-neutral flex flex-col gap-[14px] rounded-[15px] border px-400 py-450">
                  <Skeleton className="h-5 w-20" />
                  <UpcomingScheduleListSkeleton />
                </div>
              </div>
            </div>
          </div>
        </div>
      </AdminPageContainer>
    </>
  );
}

export { ScheduleManagementSkeleton };
