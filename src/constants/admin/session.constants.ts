import type { SessionRecurrenceType, SessionStatus } from '@/types/admin/session';

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  OPEN: '진행 중',
  COMPLETED: '종료',
  SCHEDULED: '예정',
  CANCELED: '취소',
};

export const SESSION_RECURRENCE_LABEL: Record<SessionRecurrenceType, string> = {
  NONE: '안 함',
  DAILY: '매일',
  WEEKLY: '매주',
  MONTHLY: '매월',
};

/** 반복하는 세션 한 회차가 이보다 짧아야 하는 기간 안내. 판정은 `getRecurrencePeriodError` */
export const RECURRENCE_PERIOD_LABEL: Record<Exclude<SessionRecurrenceType, 'NONE'>, string> = {
  DAILY: '24시간',
  WEEKLY: '7일',
  MONTHLY: '28일',
};

// TODO: [API] 정기모임 기수·반복 설정 수정 API 보류(WTH-84) — 재개되면 true로 전환, 재개하지 않기로 확정되면 관련 코드 제거 (WTH-75)
/** 세션 수정의 기수·반복 설정 칸 노출 여부 (PC 모달·모바일 페이지 공용). 현재 서버는 해당 값을 받지 않아 숨김 */
export const SESSION_OPTION_EDIT_ENABLED: boolean = false;

/** 반복 정기모임 회차의 삭제 범위 선택 문구 (세션 수정·일정 상세 공용) */
export const RECURRING_SESSION_DELETE_COPY = {
  title: '해당 세션을 삭제하시겠어요?\n반복 설정이 되어있는 세션이에요.',
  actionLabel: '이 세션 일정만 삭제',
  secondActionLabel: '이후 모든 세션 일정 삭제',
} as const;

export const SESSION_RECURRENCE_OPTIONS: SessionRecurrenceType[] = [
  'NONE',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
];
