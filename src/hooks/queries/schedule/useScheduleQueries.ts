import { useQuery, useSuspenseQuery } from '@tanstack/react-query';

import { scheduleApi } from '@/lib/apis/schedule';
import { useClubId } from '@/stores';
import { toCalendarGridRange } from '@/utils/shared/calendar';
import type { ScheduleType } from '@/types/api/schedule';
import { scheduleQueryKeys } from './scheduleQueryKeys';

export function useMonthlySchedulesQuery(
  year: number,
  month: number,
  cardinal: number | undefined,
) {
  const clubId = useClubId();
  // 그리드 6주 전체를 조회해 앞뒤 회색 칸에 걸친 다른 달 일정도 이어서 표시한다.
  const { start, end } = toCalendarGridRange(year, month);

  return useQuery({
    queryKey: scheduleQueryKeys.monthly(clubId, year, month, cardinal ?? 0),
    queryFn: () =>
      scheduleApi.getMonthly(clubId!, cardinal!, start, end).then((res) => res.data.data),
    enabled: !!clubId && cardinal !== undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useScheduleDetailQuery(id: number, type: ScheduleType) {
  const clubId = useClubId();

  return useSuspenseQuery({
    queryKey: scheduleQueryKeys.detail(clubId, id, type),
    queryFn: () => scheduleApi.getDetail(clubId!, id, type).then((res) => res.data.data),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}
