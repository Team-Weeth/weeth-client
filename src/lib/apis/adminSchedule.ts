import { apiClient } from '@/lib/apis/client';
import type { ApiResponse } from '@/types/common';
import type {
  AdminMonthlySchedule,
  AdminScheduleDetail,
  CreateEventBody,
  ScheduleType,
  UpdateEventBody,
} from '@/types/admin/schedule';
import type {
  AdminSessionListData,
  CreateSessionBody,
  SessionUpdateScope,
  UpdateSessionBody,
} from '@/types/admin/session';

// TODO: [API] 서버 WTH-69(#149)·WTH-84(#153) 머지·dev 배포 후 실제 응답으로 재검증 (WTH-75)
export const adminScheduleApi = {
  /** 일반 일정 + 정기모임 기간별 통합 조회. start·end는 ISO 로컬 일시 */
  getMonthlySchedules: (clubId: string, start: string, end: string, cardinal?: number) =>
    apiClient.get<ApiResponse<AdminMonthlySchedule>>(`/admin/clubs/${clubId}/schedules`, {
      params: { start, end, ...(cardinal !== undefined ? { cardinal } : {}) },
    }),
  getScheduleDetail: (clubId: string, id: number, type: ScheduleType) =>
    apiClient.get<ApiResponse<AdminScheduleDetail>>(`/admin/clubs/${clubId}/schedules/${id}`, {
      params: { type },
    }),
  /** 기간을 주려면 start·end를 함께 전달 (하나만 보내면 20309) */
  getSessionList: (
    clubId: string,
    options?: { cardinal?: number; period?: { start: string; end: string } },
  ) =>
    apiClient.get<ApiResponse<AdminSessionListData>>(`/admin/clubs/${clubId}/sessions`, {
      params: {
        ...(options?.cardinal !== undefined ? { cardinal: options.cardinal } : {}),
        ...(options?.period ?? {}),
      },
    }),
  createSession: (clubId: string, body: CreateSessionBody) =>
    apiClient.post<ApiResponse<null>>(`/admin/clubs/${clubId}/sessions`, body),
  updateSession: (
    clubId: string,
    sessionId: number,
    body: UpdateSessionBody,
    options?: { scope?: SessionUpdateScope; force?: boolean },
  ) =>
    apiClient.patch<ApiResponse<null>>(`/admin/clubs/${clubId}/sessions/${sessionId}`, body, {
      params: {
        scope: options?.scope ?? 'THIS_ONLY',
        force: options?.force ?? false,
      },
    }),
  deleteSession: (
    clubId: string,
    sessionId: number,
    options?: { scope?: SessionUpdateScope; force?: boolean },
  ) =>
    apiClient.delete<ApiResponse<null>>(`/admin/clubs/${clubId}/sessions/${sessionId}`, {
      params: {
        scope: options?.scope ?? 'THIS_ONLY',
        force: options?.force ?? false,
      },
    }),
  deleteSessionGroup: (clubId: string, groupId: number, options?: { force?: boolean }) =>
    apiClient.delete<ApiResponse<null>>(`/admin/clubs/${clubId}/sessions/groups/${groupId}`, {
      params: {
        force: options?.force ?? false,
      },
    }),
  createEvent: (clubId: string, body: CreateEventBody) =>
    apiClient.post<ApiResponse<string>>(`/admin/clubs/${clubId}/events`, body),
  updateEvent: (clubId: string, eventId: number, body: UpdateEventBody) =>
    apiClient.patch<ApiResponse<null>>(`/admin/clubs/${clubId}/events/${eventId}`, body),
  deleteEvent: (clubId: string, eventId: number) =>
    apiClient.delete<ApiResponse<null>>(`/admin/clubs/${clubId}/events/${eventId}`),
};
