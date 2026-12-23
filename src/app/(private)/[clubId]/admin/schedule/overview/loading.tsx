import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { MobileScheduleOverviewSkeleton } from '@/components/admin/schedule/general/MobileScheduleSkeletons';
import { SchedulePageSkeleton } from '@/components/admin/schedule/general/SchedulePageSkeleton';

export default function Loading() {
  return (
    <>
      <MobileScheduleOverviewSkeleton className="tablet:hidden" />
      <AdminPageContainer className="tablet:flex hidden">
        <SchedulePageSkeleton />
      </AdminPageContainer>
    </>
  );
}
