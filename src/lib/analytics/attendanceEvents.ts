import { trackGA } from '@/lib/analytics/ga';

/** 출석 체크 방식. QR 스캔(qr) vs 코드 직접 입력(code) — 성공·실패 비율을 방식별로 비교한다. */
export type AttendanceMethod = 'qr' | 'code';

interface AttendanceEventContext {
  clubId: string;
  sessionId: number;
  method: AttendanceMethod;
}

interface AttendanceFailEvent extends AttendanceEventContext {
  /** 백엔드 에러 코드(src/constants/attendance/error.ts). 네트워크 오류 등으로 없으면 null. */
  errorCode: number | undefined;
}

/** 출석 체크 성공 (GA4 주요 이벤트) */
export function trackAttendanceCheck({ clubId, sessionId, method }: AttendanceEventContext) {
  trackGA('attendance_check', { club_id: clubId, session_id: sessionId, method });
}

/** 출석 체크 실패 — 오답·만료·중복 등 사유를 에러 코드로 구분한다. */
export function trackAttendanceFail({ clubId, sessionId, method, errorCode }: AttendanceFailEvent) {
  trackGA('attendance_fail', {
    club_id: clubId,
    session_id: sessionId,
    method,
    error_code: errorCode ?? null,
  });
}

/** 프로필 수정 성공. 수정 필드(이름·연락처·학번 등)는 개인정보라 보내지 않는다. */
export function trackProfileEdit({ clubId }: { clubId: string }) {
  trackGA('profile_edit', { club_id: clubId });
}
