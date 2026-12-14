import { useQuery } from '@tanstack/react-query';
import { useClubId } from '@/stores';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { toUiAdminScheduleDetail } from '@/utils/calendar/calendarScheduleMapper';
import { toCalendarScheduleDetail } from '@/utils/admin/scheduleUtils';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';

/** 어드민 일정 상세 쿼리 옵션. 상세 화면과 수정 폼(Suspense)이 같은 캐시를 공유 */
function adminScheduleDetailQueryOptions(clubId: string | null, id: number, type: ScheduleType) {
  return {
    queryKey: adminQueryKeys.scheduleDetail(clubId, type, id),
    queryFn: () =>
      adminScheduleApi.getScheduleDetail(clubId!, id, type).then((res) => res.data.data),
    staleTime: 5 * 60 * 1000,
  };
}

/**
 * 어드민 일정 상세 화면용 데이터 (모바일 상세 화면·데스크톱 상세 모달 공용).
 * 어드민 상세 API로 주최·참석자·설명을 채우고, 응답 전이나 실패 시에는 목록 데이터(제목·일시·장소)로 대체.
 * `isError`는 캐시된 상세 없이 조회가 실패한 경우만 참 — 설명·참석자가 비어 보이는 이유를 화면에 안내하기 위함
 * 쿼리 키가 adminQueryKeys.schedules 아래라 일정·세션 수정·삭제 시 함께 무효화됨
 * 닫힌 모달처럼 화면에 없을 때는 `enabled: false`로 삭제된 일정의 재조회 방지
 */
function useAdminScheduleDetailQuery(
  schedule: Schedule,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const clubId = useClubId();

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    ...adminScheduleDetailQueryOptions(clubId, schedule.id, schedule.type),
    enabled: !!clubId && enabled,
  });

  return {
    clubId,
    detail: data ? toUiAdminScheduleDetail(data, clubId) : toCalendarScheduleDetail(schedule),
    isLoading,
    isError: isError && !data,
    isFetching,
    refetch,
  };
}

export { adminScheduleDetailQueryOptions, useAdminScheduleDetailQuery };
