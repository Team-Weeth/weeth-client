import type { SessionRecurrenceType } from '@/types/admin/session';
import type { AttendeeInfo } from '@/types/api/schedule';

export type ScheduleType = 'SESSION' | 'EVENT';

export interface Schedule {
  id: number;
  title: string;
  type: ScheduleType;
  start: string;
  end: string;
  location: string;
  cardinal: number;
  /** 정기모임 마감 여부. SESSION만 값이 있고 EVENT는 null */
  sessionStatus?: ScheduleSessionStatus | null;
}

export interface ScheduleDetail extends Schedule {
  content: string;
  name: string;
  createdAt: string;
  modifiedAt: string;
}

export interface CreateEventBody {
  title: string;
  content: string;
  location: string;
  cardinal: number;
  start: string;
  end: string;
}

export interface UpdateEventBody {
  title: string;
  content: string;
  location: string;
  start: string;
  end: string;
}

/** 월간 일정 목록의 정기모임 상태. 서버에는 OPEN(마감 전)·CLOSED(마감)만 존재, EVENT는 null */
export type ScheduleSessionStatus = 'OPEN' | 'CLOSED';

// TODO: [API] 서버 WTH-69 배포 후 generate:types:admin으로 Swagger 타입 재생성, 아래 수기 타입과 대조 (WTH-75)

/** GET /admin/clubs/{clubId}/schedules 응답 */
export interface AdminMonthlySchedule {
  /** 기간 내 일반 일정 수 */
  eventCount: number;
  /** 기간 내 정기모임 수 (반복 그룹 1개, 단발 정기모임은 각각 1개) */
  sessionGroupCount: number;
  /** 일반 일정 + 정기모임 통합 목록 (시작 시각 오름차순) */
  schedules: Schedule[];
}

/** GET /admin/clubs/{clubId}/schedules/{id}?type= 응답 */
export interface AdminScheduleDetail {
  id: number;
  type: ScheduleType;
  title: string;
  description: string | null;
  location: string | null;
  cardinal: number;
  start: string;
  end: string;
  creatorName: string | null;
  /** 탈퇴·추방 멤버도 값이 있음. 주최자 정보나 멤버 기록이 없으면 null */
  creatorClubMemberId: number | null;
  /** 사진 미설정, 탈퇴한 멤버, 멤버 기록이 없는 경우 null */
  creatorProfileImageUrl: string | null;
  /** 출석 코드. SESSION만 값이 있음. 어드민 상세 화면에서는 표시하지 않음 (WTH-75 결정) */
  code?: number | null;
  /** 출석 체크 시작(시작 10분 전) 전에는 참석 예정자 수, 이후에는 출석 인원 수. SESSION만 값이 있음 */
  totalAttendees?: number | null;
  /** totalAttendees와 같은 기준의 목록 (결석 제외). SESSION만 값이 있음 */
  attendees?: AttendeeInfo[] | null;
  /** 반복 정기모임만 값이 있음 */
  sessionGroupId?: number | null;
  recurrenceType?: Exclude<SessionRecurrenceType, 'NONE'> | null;
  /** YYYY-MM-DD. 반복 정기모임만 값이 있음 */
  recurrenceEndDate?: string | null;
}
