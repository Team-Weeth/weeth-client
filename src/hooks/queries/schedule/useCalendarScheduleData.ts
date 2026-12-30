import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { scheduleApi } from '@/lib/apis/schedule';
import { useClubId } from '@/stores';
import {
  useCalendarYear,
  useCalendarMonth,
  useCalendarFilters,
  useCalendarSelectedDate,
  useCalendarSelectedSchedule,
} from '@/stores/useCalendarStore';
import { useMonthlySchedulesQuery } from '@/hooks/queries/schedule/useScheduleQueries';
import { toBaseUiSchedule, toUiScheduleDetail } from '@/utils/calendar/calendarScheduleMapper';
import { toDateInputValue } from '@/utils/shared/date';
import {
  buildCalendarCells,
  buildScheduleMap,
  isScheduleOnDate,
  toSameDaySession,
} from '@/utils/shared/calendar';
import { scheduleQueryKeys } from './scheduleQueryKeys';

/** 삭제됐거나 없거나 다른 동아리의 일정(서버가 모두 404로 응답) 또는 권한이 없는 일정. 다시 시도해도 결과가 같음 */
function isScheduleUnavailableError(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status === 404 || status === 403;
}

function useCalendarScheduleData(cardinalNumber: number | undefined) {
  const clubId = useClubId();
  const year = useCalendarYear();
  const month = useCalendarMonth();
  const selectedDate = useCalendarSelectedDate();
  const { sessionEnabled, eventEnabled, attendanceOnly } = useCalendarFilters();
  const selectedSchedule = useCalendarSelectedSchedule();

  // 월별 일정 목록
  const { data: rawSchedules = [] } = useMonthlySchedulesQuery(year, month, cardinalNumber);

  // 선택된 일정의 상세 정보 — selectedSchedule이 있을 때만 fetch
  const {
    data: apiDetail,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailFetchError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: scheduleQueryKeys.detail(
      clubId,
      selectedSchedule?.id ?? null,
      selectedSchedule?.type ?? null,
    ),
    queryFn: () =>
      scheduleApi
        .getDetail(clubId!, selectedSchedule!.id, selectedSchedule!.type)
        .then((res) => res.data.data),
    enabled: !!clubId && selectedSchedule !== null,
    // 오프라인에서 요청이 보류되어 스켈레톤이 계속 남지 않도록 바로 실패 처리. 재연결 시 재조회는 따로 유지
    networkMode: 'always',
    refetchOnReconnect: true,
    retry: (failureCount, error) => !isScheduleUnavailableError(error) && failureCount < 1,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  // 상세 데이터가 오면 풍부한 UI 타입으로 변환, 로딩 중에는 기본 목록 데이터 사용
  const fullDetail = apiDetail ? toUiScheduleDetail(apiDetail, clubId) : selectedSchedule;

  // 재조회만 실패하면 이미 받은 상세 유지
  const detailError =
    detailFetchError && !apiDetail
      ? {
          isUnavailable: isScheduleUnavailableError(detailFetchError),
          isRetrying: isDetailFetching,
          onRetry: () => {
            refetchDetail();
          },
        }
      : null;

  const schedules = rawSchedules.map(toBaseUiSchedule).map(toSameDaySession);

  const filteredSchedules = schedules.filter((s) => {
    if (attendanceOnly) return s.type === 'SESSION';
    if (s.type === 'SESSION' && !sessionEnabled) return false;
    if (s.type === 'EVENT' && !eventEnabled) return false;
    return true;
  });

  // 기간 일정은 시작일~종료일 모든 날짜에 점 표시
  const eventDates = [
    ...buildScheduleMap(filteredSchedules, buildCalendarCells(year, month)).keys(),
  ].map((dateStr) => new Date(`${dateStr}T00:00:00`));

  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const activeDateStr =
    selectedDate ??
    (isCurrentMonth ? toDateInputValue(now) : `${year}-${String(month).padStart(2, '0')}-01`);
  const selectedDateSchedules = filteredSchedules.filter((s) => isScheduleOnDate(s, activeDateStr));

  const scrollKey = `${year}-${month}-${activeDateStr}`;

  return {
    filteredSchedules,
    eventDates,
    activeDateStr,
    selectedDateSchedules,
    scrollKey,
    fullDetail,
    isDetailLoading,
    detailError,
  };
}

export { useCalendarScheduleData };
