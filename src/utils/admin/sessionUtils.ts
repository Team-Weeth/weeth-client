import { DAY_META } from '@/constants/shared/date';
import type { ScheduleSessionStatus } from '@/types/admin/schedule';
import type { SessionStatus } from '@/types/admin/session';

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

function getTodayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

// 시작/종료 날짜와 오늘을 비교해 SCHEDULED(예정) | OPEN(진행중) | COMPLETED(종료) 도출
export function deriveStatusFromDateRange(
  start: string,
  end: string,
): 'SCHEDULED' | 'OPEN' | 'COMPLETED' {
  const startDate = start.split('T')[0];
  const endDate = end.split('T')[0];
  if (!startDate || !endDate) return 'SCHEDULED';

  const today = getTodayString();
  if (today < startDate) return 'SCHEDULED';
  if (today > endDate) return 'COMPLETED';
  return 'OPEN';
}

// COMPLETED/CANCELED는 서버 상태 유지, 그 외에는 날짜 기반으로 도출
export function deriveSessionStatus(
  status: SessionStatus,
  start: string,
  end: string,
): SessionStatus {
  if (status === 'COMPLETED' || status === 'CANCELED') return status;
  return deriveStatusFromDateRange(start, end);
}

// 자식(반복) 세션은 의미상 "시작 날짜에 열리는 1회차"로 간주.
// 백엔드가 자식 end를 그룹 기간만큼 늘려 보내는 케이스가 있어 start 날짜로만 판정.
export function deriveChildSessionStatus(status: SessionStatus, start: string): SessionStatus {
  return deriveSessionStatus(status, start, start);
}

/**
 * 월간 일정 목록의 서버 정기모임 상태(OPEN·CLOSED)를 화면용 SessionStatus로 변환.
 * CLOSED는 완료(COMPLETED), OPEN(마감 전)은 날짜로 예정·진행 중을 구분.
 * 서버에는 취소 상태가 없어 CANCELED로는 변환하지 않음
 */
export function toSessionStatus(
  sessionStatus: ScheduleSessionStatus | null | undefined,
  start: string,
  end: string,
): SessionStatus {
  if (sessionStatus === 'CLOSED') return 'COMPLETED';
  return deriveStatusFromDateRange(start, end);
}
