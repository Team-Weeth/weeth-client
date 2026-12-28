import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import {
  EVENT_CREATE_TIMEOUT_MESSAGE,
  SCHEDULE_ERROR_MESSAGE,
  SCHEDULE_QUERY_FAILURE_OPTIONS,
  SCHEDULE_SAVE_MUTATION_KEY,
  SESSION_CREATE_TIMEOUT_MESSAGE,
  SESSION_FORCE_REQUIRED_CODES,
  SESSION_IN_PROGRESS_DELETE_CODE,
} from '@/constants/admin/schedule.constants';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { useClubId } from '@/stores';
import { toast, toastError, toastSuccess } from '@/stores/useToastStore';
import type { CreateEventBody, UpdateEventBody } from '@/types/admin/schedule';
import type {
  CreateSessionBody,
  SessionUpdateScope,
  UpdateSessionBody,
} from '@/types/admin/session';
import { MutationCallbacks } from '@/types';
import { useSingleFlightMutation } from '@/hooks/useSingleFlightMutation';
import { adminScheduleEditDetailQueryOptions } from '@/hooks/queries/admin/useAdminScheduleDetailQuery';
import { addYearsToDateInput, toDateInputValue } from '@/utils/shared/date';
import { toCalendarGridRange } from '@/utils/shared/calendar';
import { adminQueryKeys } from './adminQueryKeys';

/**
 * 기본값('online')은 오프라인 요청을 실패 처리하지 않고 보류했다가, 다시 연결되면 저절로 실행하고 화면을 닫음.
 * 바로 실패시켜 오류를 알리고 입력값을 유지하도록 항상 요청
 */
const SAVE_NETWORK_MODE = 'always';

function getErrorCode(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.data?.code : undefined;
}

/** 세션 update(20305)/delete(20306) 응답이 "CLOSED 포함, force 필요" 에러인지 판별 */
function isSessionForceRequiredError(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const code = error.response?.data?.code;
  return SESSION_FORCE_REQUIRED_CODES.includes(code);
}

/** 출석 진행 중인 정기모임 삭제 거부(20310) 여부. 삭제 불가 안내 다이얼로그로 처리 */
function isSessionInProgressDeleteError(error: unknown): boolean {
  return getErrorCode(error) === SESSION_IN_PROGRESS_DELETE_CODE;
}

/** 응답을 받기 전에 제한 시간이 지난 오류. 서버의 저장 성공 여부를 알 수 없음 */
function isTimeoutError(error: unknown): boolean {
  return (
    isAxiosError(error) &&
    (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || error.response?.status === 504)
  );
}

/** 시간 초과 뒤에도 서버가 저장을 이어갈 수 있어, 끝났을 즈음 목록을 한 번 더 조회하기까지의 시간 */
const TIMEOUT_REFETCH_DELAY_MS = 10_000;

export { isSessionForceRequiredError, isSessionInProgressDeleteError };

/** 시간 초과로 결과를 알 수 없을 때 확인을 안내하고, 저장된 일정이 보이도록 목록을 다시 조회 */
function handleCreateTimeout(message: string, refetch: () => void) {
  toast({ title: message, variant: 'warning', duration: 6000 });
  refetch();
  setTimeout(refetch, TIMEOUT_REFETCH_DELAY_MS);
}

/** 반복 수정은 다른 회차도 바꾸므로, 화면에 없는 상세 캐시를 제거해 다음에 열 때 예전 값이 먼저 보이는 것을 방지 */
function removeInactiveScheduleDetails(queryClient: QueryClient, clubId: string | null) {
  queryClient.removeQueries({
    queryKey: adminQueryKeys.scheduleDetails(clubId),
    type: 'inactive',
  });
}

function toMonthRange(year: number, month: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${pad(month)}-01T00:00:00`,
    end: `${year}-${pad(month)}-${pad(lastDay)}T23:59:59`,
  };
}

/** 해당 월(1일~말일)에 걸친 일정과 개수. 일정 모아보기 목록에 사용 */
export function useAdminMonthlySchedules(year: number, month: number, cardinal?: number) {
  const clubId = useClubId();
  const { start, end } = toMonthRange(year, month);

  return useQuery({
    ...SCHEDULE_QUERY_FAILURE_OPTIONS,
    queryKey: adminQueryKeys.monthlySchedule(clubId, year, month, cardinal),
    queryFn: async () => {
      const res = await adminScheduleApi.getMonthlySchedules(clubId!, start, end, cardinal);
      return res.data.data;
    },
    enabled: !!clubId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/** 달력 그리드 6주 전체에 걸친 일정. 앞뒤 회색 칸의 다른 달 일정도 포함하므로 달력에만 사용 */
export function useAdminCalendarSchedules(year: number, month: number, cardinal?: number) {
  const clubId = useClubId();
  const { start, end } = toCalendarGridRange(year, month);

  return useQuery({
    ...SCHEDULE_QUERY_FAILURE_OPTIONS,
    queryKey: adminQueryKeys.calendarSchedule(clubId, year, month, cardinal),
    queryFn: async () => {
      const res = await adminScheduleApi.getMonthlySchedules(clubId!, start, end, cardinal);
      return res.data.data;
    },
    enabled: !!clubId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/** 오늘부터 1년 안의 일정. 달력에서 보는 달과 무관하게 '다가오는 일정'에 사용 */
export function useAdminUpcomingSchedules(cardinal?: number) {
  const clubId = useClubId();
  const today = toDateInputValue();

  return useQuery({
    ...SCHEDULE_QUERY_FAILURE_OPTIONS,
    queryKey: adminQueryKeys.upcomingSchedules(clubId, today, cardinal),
    queryFn: async () => {
      const res = await adminScheduleApi.getMonthlySchedules(
        clubId!,
        `${today}T00:00:00`,
        `${addYearsToDateInput(today, 1)}T23:59:59`,
        cardinal,
      );
      return res.data.data;
    },
    enabled: !!clubId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/** 해당 월에 걸친 정기모임 목록 쿼리 옵션. 기간에 걸친 반복 그룹은 그룹 전체 회차로 채워서 응답 */
export function adminMonthlySessionListQueryOptions(
  clubId: string | null,
  year: number,
  month: number,
  cardinal?: number,
) {
  const period = toMonthRange(year, month);

  return queryOptions({
    networkMode: SCHEDULE_QUERY_FAILURE_OPTIONS.networkMode,
    queryKey: adminQueryKeys.monthlySession(clubId, year, month, cardinal),
    queryFn: async () => {
      const res = await adminScheduleApi.getSessionList(clubId!, { cardinal, period });
      return res.data.data;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useAdminMonthlySessionList(year: number, month: number, cardinal?: number) {
  const clubId = useClubId();

  return useQuery({
    ...adminMonthlySessionListQueryOptions(clubId, year, month, cardinal),
    ...SCHEDULE_QUERY_FAILURE_OPTIONS,
    enabled: !!clubId,
  });
}

/** 일정 상세 (수정 폼 초기값용, Suspense) */
export function useAdminScheduleDetail(eventId: number) {
  const clubId = useClubId();
  return useSuspenseQuery(adminScheduleEditDetailQueryOptions(clubId, eventId, 'EVENT'));
}

/** 정기모임 상세 (수정 폼 초기값용, Suspense). 기수·반복 설정 초기값 포함 */
export function useAdminSessionDetail(sessionId: number) {
  const clubId = useClubId();
  return useSuspenseQuery(adminScheduleEditDetailQueryOptions(clubId, sessionId, 'SESSION'));
}

export function useCreateSchedule() {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  const refetchSchedules = () => {
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
  };

  return useSingleFlightMutation({
    mutationKey: SCHEDULE_SAVE_MUTATION_KEY,
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: (body: CreateEventBody) => adminScheduleApi.createEvent(clubId!, body),
    onSuccess: () => {
      refetchSchedules();
      toastSuccess('일정이 생성되었습니다');
    },
    onError: (error) => {
      if (isTimeoutError(error)) {
        handleCreateTimeout(EVENT_CREATE_TIMEOUT_MESSAGE, refetchSchedules);
        return;
      }
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
    },
  });
}

export function useCreateSession(callback?: MutationCallbacks) {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  const refetchSchedules = () => {
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.sessions(clubId) });
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
  };

  return useSingleFlightMutation({
    mutationKey: SCHEDULE_SAVE_MUTATION_KEY,
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: (body: CreateSessionBody) => adminScheduleApi.createSession(clubId!, body),
    onSuccess: () => {
      refetchSchedules();
      toastSuccess('세션이 생성되었습니다');
      callback?.onSuccess?.();
    },
    onError: (error) => {
      if (isTimeoutError(error)) {
        handleCreateTimeout(SESSION_CREATE_TIMEOUT_MESSAGE, refetchSchedules);
        callback?.onError?.(error);
        return;
      }
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
      callback?.onError?.(error);
    },
  });
}

interface UpdateSessionVariables {
  sessionId: number;
  body: UpdateSessionBody;
  scope?: SessionUpdateScope;
  force?: boolean;
}

export function useUpdateSession(callback?: MutationCallbacks) {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  return useSingleFlightMutation({
    mutationKey: SCHEDULE_SAVE_MUTATION_KEY,
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: ({ sessionId, body, scope, force }: UpdateSessionVariables) =>
      adminScheduleApi.updateSession(clubId!, sessionId, body, { scope, force }),
    onSuccess: () => {
      removeInactiveScheduleDetails(queryClient, clubId);
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.sessions(clubId) });
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
      toastSuccess('세션이 수정되었습니다');
      callback?.onSuccess?.();
    },
    onError: (error) => {
      // CLOSED 세션 포함 → force=true 재요청 필요한 케이스는 호출자(UI)가 처리
      if (isSessionForceRequiredError(error)) {
        callback?.onError?.(error);
        return;
      }
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
      callback?.onError?.(error);
    },
  });
}

interface DeleteSessionVariables {
  sessionId: number;
  scope?: SessionUpdateScope;
  force?: boolean;
}

export function useDeleteSession(callback?: MutationCallbacks) {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: ({ sessionId, scope, force }: DeleteSessionVariables) =>
      adminScheduleApi.deleteSession(clubId!, sessionId, { scope, force }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.sessions(clubId) });
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
      toastSuccess('세션이 삭제되었습니다');
      callback?.onSuccess?.();
    },
    onError: (error) => {
      // CLOSED 포함(force 재요청)·출석 진행 중(삭제 불가 안내)은 호출자(UI)가 처리
      if (isSessionForceRequiredError(error) || isSessionInProgressDeleteError(error)) {
        callback?.onError?.(error);
        return;
      }
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
      callback?.onError?.(error);
    },
  });
}

interface DeleteSessionGroupVariables {
  groupId: number;
  force?: boolean;
}

export function useDeleteSessionGroup(callback?: MutationCallbacks) {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: ({ groupId, force }: DeleteSessionGroupVariables) =>
      adminScheduleApi.deleteSessionGroup(clubId!, groupId, { force }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.sessions(clubId) });
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
      toastSuccess('세션 그룹이 삭제되었습니다');
      callback?.onSuccess?.();
    },
    onError: (error) => {
      if (isSessionForceRequiredError(error) || isSessionInProgressDeleteError(error)) {
        callback?.onError?.(error);
        return;
      }
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
      callback?.onError?.(error);
    },
  });
}

export function useUpdateSchedule() {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  return useSingleFlightMutation({
    mutationKey: SCHEDULE_SAVE_MUTATION_KEY,
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: ({ eventId, body }: { eventId: number; body: UpdateEventBody }) =>
      adminScheduleApi.updateEvent(clubId!, eventId, body),
    onSuccess: () => {
      removeInactiveScheduleDetails(queryClient, clubId);
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
      toastSuccess('일정이 수정되었습니다');
    },
    onError: (error) => {
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
    },
  });
}

export function useDeleteSchedule(callback?: MutationCallbacks) {
  const clubId = useClubId();
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: SAVE_NETWORK_MODE,
    mutationFn: (eventId: number) => adminScheduleApi.deleteEvent(clubId!, eventId),
    onSuccess: () => {
      if (callback?.onSuccess) {
        callback.onSuccess();
      }
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) });
      toastSuccess('일정이 삭제되었습니다');
    },
    onError: (error) => {
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      toastError(code ? (SCHEDULE_ERROR_MESSAGE[code] ?? undefined) : undefined);
    },
  });
}
