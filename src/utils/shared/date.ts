import { DAY_META } from '@/constants/shared/date';

// '2026-03-09' (HTML <input type="date"> value 포맷)
export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 'YYYY-MM-DD' 문자열에 지정한 연수를 더한 날짜를 같은 포맷으로 반환
// 윤년 2월 29일 + N년처럼 대상 월에 존재하지 않는 날짜는 해당 월의 마지막 날로 clamp한다
// (Date 생성자의 overflow 정규화로 다음 달로 밀리는 것 방지).
export function addYearsToDateInput(dateStr: string, years: number): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetYear = y + years;
  const targetMonthIndex = m - 1;
  // 대상 월의 다음 달 0일 = 대상 월의 마지막 날
  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return toDateInputValue(new Date(targetYear, targetMonthIndex, clampedDay));
}

// '2026년 3월 9일 (월)'
export function formatKoreanDate(isoString: string): string {
  const date = new Date(isoString);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const dayOfWeek = DAY_META[date.getDay()].ko;
  return `${year}년 ${month}월 ${day}일 (${dayOfWeek})`;
}

// 하루 일정: '14:00 ~ 16:00' (날짜는 목록의 날짜 헤더에 표시)
// 여러 날 일정: '12월 4일 (금) 10:00 ~ 12월 6일 (일) 18:00'
export function formatKoreanTimeRange(start: string, end: string): string {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const toTime = (date: Date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const toLabel = (date: Date) =>
    `${date.getMonth() + 1}월 ${date.getDate()}일 (${DAY_META[date.getDay()].ko}) ${toTime(date)}`;

  if (startDate.toDateString() === endDate.toDateString()) {
    return `${toTime(startDate)} ~ ${toTime(endDate)}`;
  }
  return `${toLabel(startDate)} ~ ${toLabel(endDate)}`;
}

// '3월 29일 (19:00 ~ 20:30)'
export function formatDateWithTimeRange(start: string, end: string): string {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const month = startDate.getMonth() + 1;
  const day = startDate.getDate();
  const startTime = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
  const endTime = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
  return `${month}월 ${day}일 (${startTime} ~ ${endTime})`;
}

// [['2026-03-09', [{id:1,...}, {id:2,...}]], ['2026-03-10', [{id:3,...}]]]
export function groupByStartDate<T extends { start: string }>(items: T[]): [string, T[]][] {
  const groupedByDate = new Map<string, T[]>();
  for (const item of items) {
    const dateKey = item.start.split('T')[0];
    if (!groupedByDate.has(dateKey)) groupedByDate.set(dateKey, []);
    groupedByDate.get(dateKey)!.push(item);
  }
  return Array.from(groupedByDate.entries());
}

// '2026. 7. 20(목) 14:00'
export function formatLastUpdated(isoString: string): string {
  const date = new Date(isoString);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const dayOfWeek = DAY_META[date.getDay()].ko;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}. ${month}. ${day}(${dayOfWeek}) ${hours}:${minutes}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${year}. ${month}. ${day}`;
}

export function formatCompactDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  if (!year || !month || !day) return dateStr;

  return `${year}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`;
}

export function formatTimeDisplay(timeStr: string): string {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h < 12 ? '오전' : '오후';
  const displayHour = h % 12 || 12;
  return `${period} ${displayHour}:${String(m).padStart(2, '0')}`;
}

export function formatSessionDateParts(start: string): {
  day: string;
  weekday: string;
  time: string;
  timeLabel: string;
} {
  const date = new Date(start);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours < 12 ? '오전' : '오후';
  const displayHour = hours % 12 || 12;

  return {
    day: String(day),
    weekday: DAY_META[date.getDay()].en.toUpperCase(),
    time: `${period} ${displayHour}:${minutes}`,
    timeLabel: `${month}월 ${day}일 ${period} ${displayHour}:${minutes}`,
  };
}

export function computeDDay(start: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDate = new Date(start);
  startDate.setHours(0, 0, 0, 0);
  return Math.round((startDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

// 'D-3' | 'D-day' | 'D+1'
export function formatDDay(dDay: number): string {
  if (dDay === 0) return 'D-day';
  if (dDay > 0) return `D-${dDay}`;
  return `D+${Math.abs(dDay)}`;
}

// '3월 9일 (월) 14:00 ~ 16:00'  같은 날이면 종료 시간만, 다른 날이면 전체 표기
export function formatScheduleTimeRange(start: string, end: string): string {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const isSameDay =
    startDate.getFullYear() === endDate.getFullYear() &&
    startDate.getMonth() === endDate.getMonth() &&
    startDate.getDate() === endDate.getDate();

  const toDateTime = (date: Date) => {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const dayOfWeek = DAY_META[date.getDay()].ko;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}월 ${day}일 (${dayOfWeek}) ${hours}:${minutes}`;
  };
  const toTime = (date: Date) => {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  if (isSameDay) {
    return `${toDateTime(startDate)} ~ ${toTime(endDate)}`;
  }
  return `${toDateTime(startDate)} ~ ${toDateTime(endDate)}`;
}

// '3월 9일 14:00 출석'
export function formatAttendanceTime(isoString: string): string {
  const date = new Date(isoString);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}월 ${day}일 ${hours}:${minutes} 출석`;
}

// '3월 9일 (월)' — 모바일 일정 헤더 포맷
export function formatMobileDateHeader(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = DAY_META[date.getDay()].ko;
  return `${m}월 ${d}일 (${weekday})`;
}

// 'YYYY-MM' → 'N월'
export function toMonthLabel(yearMonth: string): string {
  return `${Number(yearMonth.split('-')[1])}월`;
}

// 'YYYY-MM' → 'YYYY.MM.'
export function toPeriodLabel(yearMonth: string | undefined): string {
  if (!yearMonth) return '';
  const [year, month] = yearMonth.split('-');
  return `${year}.${month}.`;
}
