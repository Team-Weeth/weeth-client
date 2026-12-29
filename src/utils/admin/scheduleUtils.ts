import { DAY_META } from '@/constants/shared/date';
import {
  toCalendarGridRange,
  toKSTDateStr,
  toKSTTimestamp,
  toSameDaySession,
} from '@/utils/shared/calendar';
import { matchesSearch } from '@/utils/shared/matchesSearch';
import type { Schedule } from '@/types/admin/schedule';
import type { ScheduleDetail } from '@/types/calendar';

const INVALID_DATE_FALLBACK = '-';

// 'YYYY-MM-DD' 또는 'YYYY-MM-DDTHH:mm[:ss[.sss]][Z|±HH:mm]' 의 wall-clock 컴포넌트만 추출
const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;

interface ParsedDate {
  year: number;
  month: number; // 1-12
  day: number;
  hours: number;
  minutes: number;
  dayOfWeek: number; // 0=일 ~ 6=토
}

// new Date()를 거치지 않고 문자열 컴포넌트에서 직접 추출 → 타임존 변환에 의한 날짜 어긋남 방지
function parseScheduleDate(dateString: string): ParsedDate | null {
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

  // 요일은 Date.UTC 기준으로 계산 (현지 TZ와 무관)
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

export function getDayLabel(dateString: string): string {
  const parsed = parseScheduleDate(dateString);
  return parsed ? DAY_META[parsed.dayOfWeek].en : INVALID_DATE_FALLBACK;
}

export function getDayOfMonth(dateString: string): number | null {
  const parsed = parseScheduleDate(dateString);
  return parsed ? parsed.day : null;
}

export function formatScheduleDateTime(dateString: string): string {
  const parsed = parseScheduleDate(dateString);
  if (!parsed) return INVALID_DATE_FALLBACK;

  const { month, day, hours, minutes } = parsed;
  const period = hours < 12 ? '오전' : '오후';
  const displayHours = hours % 12 || 12;
  const displayMinutes = String(minutes).padStart(2, '0');

  return `${month}월 ${day}일 ${period} ${displayHours}:${displayMinutes}`;
}

/**
 * 일정 기간. 하루 일정은 날짜를 한 번만 표시.
 * 예: "12월 22일 오후 2:00 ~ 오후 4:00", "12월 24일 오전 10:00 ~ 12월 29일 오후 6:00"
 */
export function formatScheduleDateTimeRange(start: string, end: string): string {
  const startText = formatScheduleDateTime(start);
  const endText = formatScheduleDateTime(end);
  if (start.slice(0, 10) !== end.slice(0, 10)) return `${startText} ~ ${endText}`;
  return `${startText} ~ ${endText.split(' ').slice(2).join(' ')}`;
}

export function formatYearMonth(year: number, month: number): string {
  return `${year}.${String(month).padStart(2, '0')}`;
}

/** 일정 모아보기 시안 형식의 연·월 라벨. 예: 2026, 6 → "26년 6월" */
export function formatShortYearMonth(year: number, month: number): string {
  return `${String(year).slice(-2)}년 ${month}월`;
}

/** admin Schedule → user-side ScheduleDetail 변환 (CalendarGrid/UpcomingPanel 공유용) */
export function toCalendarScheduleDetail(s: Schedule): ScheduleDetail {
  return {
    id: s.id,
    title: s.title,
    start: s.start,
    end: s.end,
    type: s.type,
    location: s.location,
  };
}

/**
 * 어드민 월간 달력에 그릴 일정으로 변환.
 * 정기모임은 사용자 캘린더와 같이 회차 시작일 하루에만 표시하고, 그리드 첫 칸보다 먼저 시작한 회차는 제외.
 * 일반 일정은 시작~종료 기간 그대로 표시
 */
// TODO: [기획] 반복 정기모임의 종료 일자가 회차마다 몇 주 뒤로 저장되는 문제 — 생성 폼의 종료 일자 제한 여부 확인 (WTH-75)
export function toMonthlyCalendarSchedules(
  schedules: Schedule[],
  year: number,
  month: number,
): Schedule[] {
  const gridStart = toCalendarGridRange(year, month).start.slice(0, 10);

  return schedules
    .filter((schedule) => schedule.type !== 'SESSION' || toKSTDateStr(schedule.start) >= gridStart)
    .map(toSameDaySession);
}

/** 아직 끝나지 않은 일정만 남김. 정기모임은 달력과 같이 회차 시작일에 끝나는 것으로 판정 */
export function filterUpcomingSchedules(schedules: Schedule[], now: Date): Schedule[] {
  return schedules
    .map(toSameDaySession)
    .filter((schedule) => toKSTTimestamp(schedule.end) > now.getTime());
}

/** 주소의 `year`·`month`로 처음 보여줄 달. 하나라도 없거나 올바르지 않으면 undefined (이번 달 표시) */
export function parseYearMonthParams(
  searchParams: Pick<URLSearchParams, 'get'>,
): { year: number; month: number } | undefined {
  const year = searchParams.get('year') ?? '';
  const month = searchParams.get('month') ?? '';
  if (!/^[1-9]\d{3}$/.test(year) || !/^(0?[1-9]|1[0-2])$/.test(month)) return undefined;
  return { year: Number(year), month: Number(month) };
}

/** 일정 검색: 제목 또는 장소가 검색어와 맞으면 일치 */
export function matchesScheduleQuery(
  schedule: { title: string; location?: string | null },
  query: string,
): boolean {
  return matchesSearch(schedule.title, query) || matchesSearch(schedule.location, query);
}
