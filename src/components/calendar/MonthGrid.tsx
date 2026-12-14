'use client';

import { cn } from '@/lib/cn';
import { SCHEDULE_DOT_COLOR } from '@/constants/calendar';
import {
  buildCalendarCells,
  buildScheduleMap,
  getCalendarCellColors,
} from '@/utils/shared/calendar';
import type { ScheduleDetail } from '@/types/calendar';

interface MonthGridProps {
  year: number;
  month: number;
  selectedDate: string | null;
  schedules?: ScheduleDetail[];
  onDateClick: (dateStr: string) => void;
  /** 앞뒤 달 날짜를 눌렀을 때 호출. 넘기지 않으면 앞뒤 달 날짜는 비활성화 */
  onCrossMonthDateClick?: (dateStr: string, year: number, month: number) => void;
  /**
   * 점을 일정 개수만큼 표시할지 여부. 기간 일정은 해당하는 날짜마다 포함.
   * 기본값은 시작일 기준으로 유형별 1개만 표시
   */
  showDotPerSchedule?: boolean;
}

const DOT_TYPES = [
  { type: 'SESSION', label: '세션' },
  { type: 'EVENT', label: '일반 일정' },
] as const;

function groupByStartDate(schedules: ScheduleDetail[]): Map<string, ScheduleDetail[]> {
  const map = new Map<string, ScheduleDetail[]>();
  for (const schedule of schedules) {
    const date = schedule.start.slice(0, 10);
    map.set(date, [...(map.get(date) ?? []), schedule]);
  }
  return map;
}

function MonthGrid({
  year,
  month,
  selectedDate,
  schedules,
  onDateClick,
  onCrossMonthDateClick,
  showDotPerSchedule = false,
}: MonthGridProps) {
  const cells = buildCalendarCells(year, month);

  const schedulesByDate = showDotPerSchedule
    ? buildScheduleMap(schedules ?? [], cells)
    : groupByStartDate(schedules ?? []);

  // 점은 색으로만 구분되므로 같은 정보를 날짜 버튼의 접근성 라벨에도 포함
  const getScheduleDots = (cell: (typeof cells)[number]) => {
    if (!cell.isCurrentMonth) return [];
    const daySchedules = schedulesByDate.get(cell.dateStr) ?? [];
    return DOT_TYPES.flatMap(({ type, label }) => {
      const count = daySchedules.filter((s) => s.type === type).length;
      if (count === 0) return [];
      return [
        {
          color: SCHEDULE_DOT_COLOR[type],
          label: showDotPerSchedule ? `${label} ${count}개` : label,
          dotCount: showDotPerSchedule ? count : 1,
        },
      ];
    });
  };

  return (
    <div className="grid grid-cols-7 gap-y-200">
      {cells.map((cell) => {
        const isSelected = cell.isCurrentMonth && selectedDate === cell.dateStr;
        const isTodayHighlighted = cell.isToday && !selectedDate;
        const isClickable = cell.isCurrentMonth || onCrossMonthDateClick !== undefined;
        const dots = getScheduleDots(cell);
        const { bg: cellBg, text: textColor } = getCalendarCellColors(
          cell.isCurrentMonth,
          isSelected,
          isTodayHighlighted,
          cell.dayOfWeek,
        );

        return (
          <button
            key={cell.dateStr}
            type="button"
            aria-label={`${cell.dateStr}${cell.isToday ? ' (오늘)' : ''}${
              dots.length > 0 ? `, ${dots.map((dot) => dot.label).join('·')} 있음` : ''
            }`}
            aria-pressed={isSelected}
            disabled={!isClickable}
            onClick={() =>
              cell.isCurrentMonth
                ? onDateClick(cell.dateStr)
                : onCrossMonthDateClick?.(cell.dateStr, cell.year, cell.month)
            }
            className={cn(
              'flex h-11 flex-col items-center justify-center gap-[3px]',
              isClickable ? 'cursor-pointer' : 'cursor-default',
            )}
          >
            <span
              className={cn(
                'typo-button2 flex size-7 items-center justify-center rounded-full transition-colors',
                cellBg,
                textColor,
                !cellBg && isClickable && 'hover:bg-container-neutral-alternative',
              )}
            >
              {cell.day}
            </span>
            {/* 점이 칸 너비를 넘으면 다음 줄로 넘김 */}
            <div className="flex min-h-[4px] w-full flex-wrap items-center justify-center gap-[2px]">
              {dots.flatMap((dot) =>
                Array.from({ length: dot.dotCount }, (_, i) => (
                  <span
                    key={`${dot.label}-${i}`}
                    data-testid="schedule-dot"
                    className={cn('size-[4px] shrink-0 rounded-full', dot.color)}
                  />
                )),
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export { MonthGrid, type MonthGridProps };
