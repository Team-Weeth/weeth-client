import { getDaysInMonth, getFirstDayOfMonth } from '@/utils/shared/date';
import type { ScheduleDetail } from '@/types/calendar';

export type CalendarCell = {
  day: number;
  year: number;
  month: number;
  dateStr: string; // 'YYYY-MM-DD'
  dayOfWeek: number; // 0=Sun, 6=Sat
  isCurrentMonth: boolean;
  isToday: boolean;
};

export function buildCalendarCells(year: number, month: number): CalendarCell[] {
  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const prevMonthDays = getDaysInMonth(year, month === 1 ? 12 : month - 1);
  const totalCells = 6 * 7;

  const toDateStr = (y: number, m: number, d: number) =>
    `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  return Array.from({ length: totalCells }, (_, i) => {
    const dayOfWeek = i % 7;
    if (i < firstDay) {
      const day = prevMonthDays - (firstDay - 1 - i);
      const m = month === 1 ? 12 : month - 1;
      const y = month === 1 ? year - 1 : year;
      return {
        day,
        year: y,
        month: m,
        dateStr: toDateStr(y, m, day),
        dayOfWeek,
        isCurrentMonth: false,
        isToday: false,
      };
    } else if (i < firstDay + daysInMonth) {
      const day = i - firstDay + 1;
      return {
        day,
        year,
        month,
        dateStr: toDateStr(year, month, day),
        dayOfWeek,
        isCurrentMonth: true,
        isToday: year === todayYear && month === todayMonth && day === todayDay,
      };
    } else {
      const day = i - firstDay - daysInMonth + 1;
      const m = month === 12 ? 1 : month + 1;
      const y = month === 12 ? year + 1 : year;
      return {
        day,
        year: y,
        month: m,
        dateStr: toDateStr(y, m, day),
        dayOfWeek,
        isCurrentMonth: false,
        isToday: false,
      };
    }
  });
}

const ISO_OFFSET_PATTERN = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// 오프셋이 있는 ISO 문자열을 오프셋 없는 KST 벽시계 시각(YYYY-MM-DDTHH:mm:ss)으로 변환
// 오프셋 없는 값은 이미 KST라 그대로 반환. new Date()로 해석하면 실행 환경 시간대에 따라 날짜가 달라짐
function toKSTWallClock(isoString: string): string {
  if (!ISO_OFFSET_PATTERN.test(isoString)) return isoString;
  const time = new Date(isoString).getTime();
  if (isNaN(time)) return isoString;
  return new Date(time + KST_OFFSET_MS).toISOString().slice(0, 19);
}

/** ISO 문자열의 KST 날짜(YYYY-MM-DD). 오프셋 없는 값은 KST 시각으로 해석 */
export function toKSTDateStr(isoString: string): string {
  return toKSTWallClock(isoString).split('T')[0];
}

/** ISO 문자열의 시각(ms). 오프셋 없는 값은 KST 시각으로 해석 */
export function toKSTTimestamp(isoString: string): number {
  return new Date(`${toKSTWallClock(isoString)}+09:00`).getTime();
}

// 반복 정기모임 회차는 종료일이 몇 주 뒤로 저장되는 경우가 있어(WTH-75 TODO 참고),
// 세션은 회차 시작일 하루에만 표시. 일반 일정은 그대로 반환
export function toSameDaySession<T extends { type: string; start: string; end: string }>(
  schedule: T,
): T {
  const start = toKSTWallClock(schedule.start);
  const end = toKSTWallClock(schedule.end);
  const startDate = start.slice(0, 10);
  if (schedule.type !== 'SESSION' || end.slice(0, 10) === startDate) return schedule;

  const sameDayEnd = `${startDate}T${end.slice(11, 19)}`;
  // 시작 시각에 오프셋이 있으면 종료 시각도 같은 기준으로 해석되도록 오프셋 유지
  const offset = ISO_OFFSET_PATTERN.test(schedule.start) ? '+09:00' : '';
  // 자정을 넘기는 모임은 종료 시각이 시작보다 앞서므로 시작일의 끝으로 보정
  return {
    ...schedule,
    end: `${sameDayEnd > start ? sameDayEnd : `${startDate}T23:59:59`}${offset}`,
  };
}

// 월간 그리드(6주) 전체 기간. 앞뒤 회색 칸에 걸친 다른 달 일정까지 조회할 때 사용
export function toCalendarGridRange(year: number, month: number) {
  const cells = buildCalendarCells(year, month);
  return {
    start: `${cells[0].dateStr}T00:00:00`,
    end: `${cells[cells.length - 1].dateStr}T23:59:59`,
  };
}

/**
 * 달력에 표시할 마지막 날짜(KST). 00:00에 끝나는 일정은 그날 진행되는 시간이 없으므로 전날까지로 판정.
 * 시작일보다 앞서지는 않음
 */
export function toDisplayEndDateStr(schedule: Pick<ScheduleDetail, 'start' | 'end'>): string {
  const [endDate, endTime] = toKSTWallClock(schedule.end).split('T');
  if (!endTime || !/^00:00(:00(\.0+)?)?$/.test(endTime)) return endDate;
  if (endDate <= toKSTDateStr(schedule.start)) return endDate;
  return new Date(Date.parse(`${endDate}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

// 시작일~종료일(KST, 양 끝 포함) 사이에 dateStr('YYYY-MM-DD')이 들어가는지 판정
export function isScheduleOnDate(schedule: Pick<ScheduleDetail, 'start' | 'end'>, dateStr: string) {
  return toKSTDateStr(schedule.start) <= dateStr && dateStr <= toDisplayEndDateStr(schedule);
}

// cells: buildCalendarCells()가 반환한 42개 셀 — 가시 범위 외 날짜로의 확장을 차단해
// 종료일이 먼 일정(예: 9999년)에서 수백만 번 반복이 일어나는 것을 막는다.
export function buildScheduleMap(
  schedules: ScheduleDetail[],
  cells: CalendarCell[],
): Map<string, ScheduleDetail[]> {
  const map = new Map<string, ScheduleDetail[]>();
  if (cells.length === 0) return map;
  const rangeStart = cells[0].dateStr;
  const rangeEnd = cells[cells.length - 1].dateStr;
  for (const s of schedules) {
    const startStr = toKSTDateStr(s.start);
    const endStr = toDisplayEndDateStr(s);
    const effectiveStart = startStr < rangeStart ? rangeStart : startStr;
    const effectiveEnd = endStr > rangeEnd ? rangeEnd : endStr;
    if (effectiveStart > effectiveEnd) continue;
    const cursor = new Date(`${effectiveStart}T00:00:00`);
    const endDate = new Date(`${effectiveEnd}T00:00:00`);
    while (cursor <= endDate) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return map;
}

export function getCalendarCellColors(
  isCurrentMonth: boolean,
  isSelected: boolean,
  isTodayHighlighted: boolean,
  dayOfWeek: number,
): { bg: string; text: string } {
  const bg = isSelected ? 'bg-brand-primary' : isTodayHighlighted ? 'bg-container-primary' : '';
  let text: string;
  if (!isCurrentMonth) text = 'text-text-disabled';
  else if (isSelected || isTodayHighlighted) text = 'text-text-inverse';
  else if (dayOfWeek === 0) text = 'text-state-error';
  else if (dayOfWeek === 6) text = 'text-state-success';
  else text = 'text-text-normal';
  return { bg, text };
}

export interface WeekScheduleSegment {
  schedule: ScheduleDetail;
  /** 주 안에서 막대가 시작하는 열(0=일요일) */
  startCol: number;
  /** 막대가 차지하는 열 수 */
  span: number;
  /** 세로 줄 번호. 같은 줄의 막대끼리는 열이 겹치지 않음 */
  lane: number;
  /** 일정의 실제 시작일/종료일이 이 주 안에 있는지 — 이전/다음 주로 이어지는 쪽은 모서리를 각지게 표시 */
  isStart: boolean;
  isEnd: boolean;
}

// 한 주(7칸)에 걸치는 일정을 막대 조각으로 나누고 줄을 배정
// 먼저 시작하고 긴 일정이 위 줄을 차지하도록 정렬한 뒤, 비어 있는 가장 위 줄에 배치
export function layoutWeekSegments(
  schedules: ScheduleDetail[],
  weekCells: CalendarCell[],
): WeekScheduleSegment[] {
  if (weekCells.length === 0) return [];
  const weekStart = weekCells[0].dateStr;
  const weekEnd = weekCells[weekCells.length - 1].dateStr;

  const pieces = schedules.flatMap((schedule) => {
    const startStr = toKSTDateStr(schedule.start);
    const endStr = toDisplayEndDateStr(schedule);
    const clippedStart = startStr < weekStart ? weekStart : startStr;
    const clippedEnd = endStr > weekEnd ? weekEnd : endStr;
    if (clippedStart > clippedEnd) return [];
    const startCol = weekCells.findIndex((c) => c.dateStr === clippedStart);
    const endCol = weekCells.findIndex((c) => c.dateStr === clippedEnd);
    if (startCol === -1 || endCol === -1) return [];
    return [
      {
        schedule,
        startCol,
        span: endCol - startCol + 1,
        isStart: startStr >= weekStart,
        isEnd: endStr <= weekEnd,
      },
    ];
  });

  pieces.sort(
    (a, b) =>
      a.startCol - b.startCol ||
      b.span - a.span ||
      a.schedule.start.localeCompare(b.schedule.start),
  );

  const laneLastCol: number[] = [];
  return pieces.map((piece) => {
    let lane = laneLastCol.findIndex((lastCol) => lastCol < piece.startCol);
    if (lane === -1) lane = laneLastCol.length;
    laneLastCol[lane] = piece.startCol + piece.span - 1;
    return { ...piece, lane };
  });
}
