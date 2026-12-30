import { DAY_META } from '@/constants/shared/date';
import { toKSTDateStr, toKSTTimestamp } from '@/utils/shared/calendar';
import type { ScheduleSessionStatus } from '@/types/admin/schedule';
import type { AdminSessionGroup, SessionStatus } from '@/types/admin/session';

const INVALID_DATE_FALLBACK = '-';

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;

interface ParsedSessionDate {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  dayOfWeek: number;
}

function parseSessionDate(dateString: string): ParsedSessionDate | null {
  const match = ISO_PATTERN.exec(dateString);
  if (!match) return null;

  const [, y, mo, d, h = '0', mi = '0'] = match;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hours = Number(h);
  const minutes = Number(mi);

  // 시간/분 범위 가드 (ISO_PATTERN의 \d{2}는 숫자 개수만 보장하고 25:99 같은 값도 통과시키므로 별도 검증)
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(utc.getTime()) ||
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
    hours,
    minutes,
    dayOfWeek: utc.getUTCDay(),
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatSessionDate(dateString: string): string {
  const parsed = parseSessionDate(dateString);
  return parsed
    ? `${parsed.year}.${pad2(parsed.month)}.${pad2(parsed.day)}`
    : INVALID_DATE_FALLBACK;
}

export function formatSessionDateRange(start: string, end: string): string {
  return `${formatSessionDate(start)} ~ ${formatSessionDate(end)}`;
}

export function formatSessionDayLabel(dateString: string): string {
  const parsed = parseSessionDate(dateString);
  return parsed ? `${DAY_META[parsed.dayOfWeek].ko}요일` : INVALID_DATE_FALLBACK;
}

export function formatSessionTime(dateString: string): string {
  const parsed = parseSessionDate(dateString);
  if (!parsed) return INVALID_DATE_FALLBACK;

  const period = parsed.hours < 12 ? '오전' : '오후';
  const displayHours = parsed.hours % 12 || 12;
  return `${period} ${displayHours}:${pad2(parsed.minutes)}`;
}

export function formatSessionTimeRange(start: string, end: string): string {
  return `${formatSessionTime(start)} ~ ${formatSessionTime(end)}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 세션의 실제 종료 시각(ms). 반복 회차는 종료일이 몇 주 뒤로 저장된 경우가 있어(WTH-75)
 * 종료일은 무시하고, 시작 이후 처음 돌아오는 종료 시각을 사용. 자정을 넘기는 회차는 다음 날에 종료.
 * 단일 세션은 여러 날 진행할 수 있어 저장된 종료 일시를 그대로 사용
 */
function toSessionEndTimestamp(start: string, end: string, isRecurring: boolean): number {
  const endMs = toKSTTimestamp(end);
  if (!isRecurring) return endMs;

  const startMs = toKSTTimestamp(start);
  const duration = (endMs - startMs) % DAY_MS;
  return startMs + (duration > 0 ? duration : duration + DAY_MS);
}

function deriveStatusFromTimestamps(
  startMs: number,
  endMs: number,
  now: number,
): 'SCHEDULED' | 'OPEN' | 'COMPLETED' {
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 'SCHEDULED';

  if (now < startMs) return 'SCHEDULED';
  if (now >= endMs) return 'COMPLETED';
  return 'OPEN';
}

/** 회차(단일 세션 포함) 상태. COMPLETED/CANCELED는 서버 상태 유지, 그 외에는 시작·종료 시각으로 판정. 화면 표시는 `useCurrentMinute` 값을 now로 전달해야 시각이 지날 때 갱신 */
export function deriveSessionStatus(
  status: SessionStatus,
  start: string,
  end: string,
  isRecurring: boolean,
  now = Date.now(),
): SessionStatus {
  if (status === 'COMPLETED' || status === 'CANCELED') return status;
  return deriveStatusFromTimestamps(
    toKSTTimestamp(start),
    toSessionEndTimestamp(start, end, isRecurring),
    now,
  );
}

/** 세션 묶음 상태. 첫 회차 시작부터 마지막 회차 종료까지 진행 중으로 판정. 단일 세션은 회차 하나인 묶음 */
export function deriveSessionGroupStatus(
  group: Pick<AdminSessionGroup, 'groupId' | 'status' | 'startDate' | 'endDate' | 'sessions'>,
  now = Date.now(),
): SessionStatus {
  if (group.status === 'COMPLETED' || group.status === 'CANCELED') return group.status;

  const first = group.sessions[0];
  const last = group.sessions.at(-1);
  if (!first || !last) {
    return deriveStatusFromTimestamps(
      toKSTTimestamp(`${group.startDate}T00:00:00`),
      toKSTTimestamp(`${group.endDate ?? group.startDate}T23:59:59`),
      now,
    );
  }
  return deriveStatusFromTimestamps(
    toKSTTimestamp(first.start),
    toSessionEndTimestamp(last.start, last.end, group.groupId !== null),
    now,
  );
}

/** 모바일 출석 관리 링크 표시 여부. 출석은 시작 10분 전부터 가능하므로 예정이어도 당일이면 표시 */
export function canManageAttendance(
  status: SessionStatus,
  start: string,
  now = Date.now(),
): boolean {
  return (
    status !== 'SCHEDULED' || toKSTDateStr(start) === toKSTDateStr(new Date(now).toISOString())
  );
}

/**
 * 월간 일정 목록의 서버 정기모임 상태(OPEN·CLOSED)를 화면용 SessionStatus로 변환.
 * CLOSED는 완료(COMPLETED), OPEN(마감 전)은 시각으로 예정·진행 중을 구분.
 * 서버에는 취소 상태가 없어 CANCELED로는 변환하지 않음
 */
export function toSessionStatus(
  sessionStatus: ScheduleSessionStatus | null | undefined,
  start: string,
  end: string,
  isRecurring: boolean,
): SessionStatus {
  if (sessionStatus === 'CLOSED') return 'COMPLETED';
  return deriveSessionStatus('OPEN', start, end, isRecurring);
}
