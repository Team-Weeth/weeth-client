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

// TODO: [API] 서버 WTH-84(#153) 머지·배포 후 true로 전환 (WTH-75)
// 전환 시 함께 할 작업: 상세 응답의 cardinalChangeable·recurrenceChangeable·recurrenceTypeChangeable로 선택지 비활성화,
// 일정 관리 화면처럼 부모 그룹 없이 연 수정은 상세 응답의 sessionGroupId로 반복 여부 판정
/** 세션 수정의 기수·반복 설정 칸 노출 여부 (PC 모달·모바일 페이지 공용). 현재 서버는 해당 값을 받지 않아 숨김 */
export const SESSION_OPTION_EDIT_ENABLED: boolean = false;

export const SESSION_RECURRENCE_OPTIONS: SessionRecurrenceType[] = [
  'NONE',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
];
