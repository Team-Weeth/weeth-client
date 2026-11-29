import { trackGA } from '@/lib/analytics/ga';

interface AttendanceEventContext {
  clubId: string;
  sessionId: number;
}

interface AttendanceFailEvent extends AttendanceEventContext {
  /** 백엔드 에러 코드(src/constants/attendance/error.ts). 네트워크 오류 등으로 없으면 null. */
  errorCode: number | undefined;
}

/** 출석 체크 성공 (GA4 주요 이벤트) */
export function trackAttendanceCheck({ clubId, sessionId }: AttendanceEventContext) {
  trackGA('attendance_check', { club_id: clubId, session_id: sessionId });
}

/** 출석 체크 실패 — 오답·만료·중복 등 사유를 에러 코드로 구분한다. */
export function trackAttendanceFail({ clubId, sessionId, errorCode }: AttendanceFailEvent) {
  trackGA('attendance_fail', {
    club_id: clubId,
    session_id: sessionId,
    error_code: errorCode ?? null,
  });
}

/** 프로필 수정 성공. 수정 필드(이름·연락처·학번 등)는 개인정보라 보내지 않는다. */
export function trackProfileEdit({ clubId }: { clubId: string }) {
  trackGA('profile_edit', { club_id: clubId });
}
