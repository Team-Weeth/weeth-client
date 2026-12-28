'use client';

import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { DAY_META, DAY_HEADER_COLOR } from '@/constants/shared/date';
import {
  buildCalendarCells,
  buildScheduleMap,
  getCalendarCellColors,
  layoutWeekSegments,
} from '@/utils/shared/calendar';
import { OtherMonthScheduleFade } from '@/components/calendar/OtherMonthScheduleFade';
import { Tag, type TagProps } from '@/components/ui/tag';
import type { ScheduleDetail } from '@/types/calendar';
import { CalendarDayPopup } from '@/components/calendar/CalendarDayPopup';
import { CONTENT_FADE_IN_CLASS } from '@/constants/admin/motion.constants';
import { useCalendarGridInteraction } from '@/hooks/admin/useCalendarGridInteraction';

const MAX_VISIBLE_TAGS = 2;

const SCHEDULE_TAG_VARIANT: Record<string, TagProps['variant']> = {
  SESSION: 'primary',
  EVENT: 'secondary',
};

interface CalendarGridProps {
  year: number;
  month: number;
  schedules?: ScheduleDetail[];
  selectedDate?: string | null;
  onSelectDate?: (date: string) => void;
  onScheduleClick?: (schedule: ScheduleDetail) => void;
  onCrossMonthDateClick?: (dateStr: string, year: number, month: number) => void;
  /** 월이 바뀔 때 날짜 영역을 페이드로 표시할지 여부. 첫 렌더에는 false로 전달 */
  fadeOnMonthChange?: boolean;
  className?: string;
  /** 제품 투어 대상 표시용 (`tourTarget()`) */
  'data-tour'?: string;
}

function CalendarGrid({
  year,
  month,
  schedules = [],
  selectedDate,
  onSelectDate,
  onScheduleClick,
  onCrossMonthDateClick,
  fadeOnMonthChange = false,
  className,
  'data-tour': dataTour,
}: CalendarGridProps) {
  const cells = buildCalendarCells(year, month);
  const totalRows = cells.length / 7;
  const scheduleMap = buildScheduleMap(schedules, cells);
  const weeks = Array.from({ length: totalRows }, (_, row) => {
    const weekCells = cells.slice(row * 7, row * 7 + 7);
    return { weekCells, segments: layoutWeekSegments(schedules, weekCells) };
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isPopupVisible, popupState, handleCellClick, closePopup } = useCalendarGridInteraction({
    wrapperRef,
    selectedDate,
    onSelectDate,
    onCrossMonthDateClick,
  });

  return (
    <div ref={wrapperRef} className={cn('relative h-[636px]', className)} data-tour={dataTour}>
      <div className="border-line bg-container-neutral flex h-full flex-col overflow-hidden rounded-[15px] border shadow-sm">
        {/* Weekday header row */}
        <div className="border-line grid shrink-0 grid-cols-[repeat(7,minmax(0,1fr))] border-b">
          {DAY_META.map((d, i) => (
            <div
              key={d.en}
              className={cn(
                'typo-body1 flex h-[33px] items-center justify-center',
                DAY_HEADER_COLOR[i],
              )}
            >
              {d.ko}
            </div>
          ))}
        </div>

        {/* Date cells */}
        <div
          key={`${year}-${month}`}
          className={cn('grid flex-1 auto-rows-fr', fadeOnMonthChange && CONTENT_FADE_IN_CLASS)}
        >
          {weeks.map(({ weekCells, segments }, row) => (
            <div
              key={weekCells[0].dateStr}
              className="relative grid grid-cols-[repeat(7,minmax(0,1fr))]"
            >
              {weekCells.map((cell, col) => {
                const isLastCol = col === 6;
                const isLastRow = row === totalRows - 1;

                const hiddenCount = segments.filter(
                  (seg) =>
                    seg.lane >= MAX_VISIBLE_TAGS &&
                    seg.startCol <= col &&
                    col < seg.startCol + seg.span,
                ).length;

                const isSelected = selectedDate === cell.dateStr && cell.isCurrentMonth;
                const isTodayHighlighted = cell.isToday && !selectedDate;
                const { bg: circleBg, text: dateTextColor } = getCalendarCellColors(
                  cell.isCurrentMonth,
                  isSelected,
                  isTodayHighlighted,
                  cell.dayOfWeek,
                );

                return (
                  <div
                    key={cell.dateStr}
                    data-calendar-cell={cell.dateStr}
                    onClick={(e) => handleCellClick(cell, row, col, totalRows, e)}
                    className={cn(
                      'flex flex-col items-start justify-self-stretch overflow-hidden pt-300 pr-200 pb-[6px] pl-[6px]',
                      (cell.isCurrentMonth || onCrossMonthDateClick) && 'cursor-pointer',
                      !isLastRow && 'border-line border-b',
                      !isLastCol && 'border-line border-r',
                    )}
                  >
                    {/* Date header: overflow badge (left) + date number (right) */}
                    <div
                      className={cn(
                        'flex h-6 w-full shrink-0 items-start',
                        hiddenCount > 0 ? 'justify-between' : 'justify-end',
                      )}
                    >
                      {hiddenCount > 0 && (
                        <span
                          className={cn(
                            'typo-caption1 bg-text-disabled/10 text-text-normal rounded-[5px] px-200 py-[2px]',
                            !cell.isCurrentMonth && 'opacity-50',
                          )}
                        >
                          +{hiddenCount}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`${cell.dateStr}${cell.isToday ? ' (오늘)' : ''}`}
                        aria-pressed={isSelected}
                        disabled={!cell.isCurrentMonth && !onCrossMonthDateClick}
                        className={cn(
                          'typo-caption2 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-center transition-colors',
                          circleBg,
                          dateTextColor,
                          !circleBg &&
                            (cell.isCurrentMonth || onCrossMonthDateClick) &&
                            'hover:bg-container-neutral-alternative',
                          !cell.isCurrentMonth && !onCrossMonthDateClick && 'cursor-default',
                        )}
                      >
                        {cell.day}
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* 일정 막대 — 여러 날에 걸친 일정은 한 막대로 연결. 클릭은 아래 셀로 통과시켜 날짜 팝업 열기 */}
              <div className="pointer-events-none absolute inset-x-0 top-[40px] grid auto-rows-[20px] grid-cols-[repeat(7,minmax(0,1fr))] gap-y-[2px]">
                {segments
                  .filter((seg) => seg.lane < MAX_VISIBLE_TAGS)
                  .map((seg) => (
                    <Tag
                      key={`${seg.schedule.type}-${seg.schedule.id}`}
                      variant={SCHEDULE_TAG_VARIANT[seg.schedule.type] ?? 'primary'}
                      className={cn(
                        'flex w-auto min-w-0 rounded-none py-[2px]',
                        seg.isStart && 'ml-[6px] rounded-l-[5px]',
                        seg.isEnd && 'mr-200 rounded-r-[5px]',
                      )}
                      style={{
                        gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                        gridRow: seg.lane + 1,
                      }}
                    >
                      <span className="min-w-0 flex-1 truncate">{seg.schedule.title}</span>
                    </Tag>
                  ))}
                <OtherMonthScheduleFade
                  segments={segments.filter((seg) => seg.lane < MAX_VISIBLE_TAGS)}
                  weekCells={weekCells}
                  endMarginClassName="mr-200"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Day popup */}
      {isPopupVisible && popupState && (
        <div
          key={popupState.dateStr}
          className="animate-in fade-in zoom-in-95 absolute z-10 duration-150 ease-out motion-reduce:animate-none"
          style={{
            top: popupState.top,
            bottom: popupState.bottom,
            left: popupState.left,
            right: popupState.right,
          }}
        >
          <CalendarDayPopup
            date={popupState.formattedDate}
            schedules={scheduleMap.get(popupState.dateStr) ?? []}
            onClose={closePopup}
            onScheduleClick={(schedule) => {
              closePopup();
              onScheduleClick?.(schedule);
            }}
          />
        </div>
      )}
    </div>
  );
}

export { CalendarGrid, type CalendarGridProps };
