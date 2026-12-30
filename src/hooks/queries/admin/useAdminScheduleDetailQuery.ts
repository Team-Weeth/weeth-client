import { useQuery } from '@tanstack/react-query';
import { SCHEDULE_QUERY_FAILURE_OPTIONS } from '@/constants/admin/schedule.constants';
import { useClubId } from '@/stores';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { toUiAdminScheduleDetail } from '@/utils/calendar/calendarScheduleMapper';
import { toCalendarScheduleDetail } from '@/utils/admin/scheduleUtils';
import type { Schedule, ScheduleType } from '@/types/admin/schedule';

/** 어드민 일정 상세 쿼리 옵션. 다른 운영진의 수정과 멤버의 출석 체크가 바로 보이도록 열 때마다 재조회 */
function adminScheduleDetailQueryOptions(clubId: string | null, id: number, type: ScheduleType) {
  return {
    queryKey: adminQueryKeys.scheduleDetail(clubId, type, id),
    queryFn: () =>
      adminScheduleApi.getScheduleDetail(clubId!, id, type).then((res) => res.data.data),
    staleTime: 0,
  };
}

/**
 * 수정 폼 초기값용 쿼리 옵션.
 * 폼은 처음 받은 값으로 한 번만 채워지고 저장 시 모든 필드를 전송하므로, 예전 캐시로 열리면 다른 운영진의 수정을 되돌림.
 * 상세 화면과 키를 나누고, 폼이 닫히면 `ScheduleEditBoundary`가 캐시를 제거
 */
function adminScheduleEditDetailQueryOptions(
  clubId: string | null,
  id: number,
  type: ScheduleType,
) {
  return {
    ...adminScheduleDetailQueryOptions(clubId, id, type),
    ...SCHEDULE_QUERY_FAILURE_OPTIONS,
    queryKey: adminQueryKeys.scheduleEditDetail(clubId, type, id),
    staleTime: Infinity,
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

export { adminScheduleEditDetailQueryOptions, useAdminScheduleDetailQuery };
