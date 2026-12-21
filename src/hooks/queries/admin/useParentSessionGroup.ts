import { useQueryClient } from '@tanstack/react-query';
import { useClubId } from '@/stores';
import { adminMonthlySessionListQueryOptions } from '@/hooks/queries/admin/useAdminScheduleQueries';
import { isRepeating } from '@/utils/admin/sessionScheduleListUtils';
import type { Schedule } from '@/types/admin/schedule';
import type { AdminSessionGroup, AdminSessionListData } from '@/types/admin/session';

/**
 * 통합 일정 목록의 세션이 속한 반복 그룹 조회. 통합 목록에는 그룹 정보가 없어 세션 목록에서 검색.
 * 일반 일정과 단발 세션은 undefined, 조회 실패나 목록에 없는 세션은 단발 세션과 구분되도록 예외로 전달
 */
// TODO: [API] 서버 WTH-84(#153) 배포 후 상세 응답의 sessionGroupId로 판정하고 목록 조회 제거 (WTH-75)
function useParentSessionGroup() {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  // 보고 있는 달이 아니라 세션이 시작하는 달로 조회 — 다른 달의 세션도 찾기 위함
  const getOptions = ({ start, cardinal }: Schedule) =>
    adminMonthlySessionListQueryOptions(
      clubId,
      Number(start.slice(0, 4)),
      Number(start.slice(5, 7)),
      cardinal,
    );

  const prefetchParentGroup = (schedule: Schedule) => {
    if (schedule.type === 'SESSION') void queryClient.prefetchQuery(getOptions(schedule));
  };

  const fetchParentGroup = async (schedule: Schedule): Promise<AdminSessionGroup | undefined> => {
    if (schedule.type !== 'SESSION') return undefined;
    const options = getOptions(schedule);
    const findGroup = (data: AdminSessionListData) =>
      data.sessions.find((group) => group.sessions.some((s) => s.id === schedule.id));

    // 캐시 이후에 생긴 세션일 수 있으므로 목록에 없으면 한 번 새로 조회
    const group =
      findGroup(await queryClient.fetchQuery(options)) ??
      findGroup(await queryClient.fetchQuery({ ...options, staleTime: 0 }));
    if (!group) throw new Error('세션 목록에 없는 세션');
    // 단발 세션도 recurrenceType이 null인 그룹으로 응답되므로 반복 그룹만 반환
    return isRepeating(group) ? group : undefined;
  };

  return { prefetchParentGroup, fetchParentGroup };
}

export { useParentSessionGroup };
