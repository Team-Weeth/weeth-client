'use client';

import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/cn';
import { DAY_META, DAY_HEADER_COLOR } from '@/constants/shared/date';
import {
  buildCalendarCells,
  buildScheduleMap,
  getCalendarCellColors,
  layoutWeekSegments,
} from '@/utils/shared/calendar';
import { Tag, type TagProps } from '@/components/ui/tag';
import type { ScheduleDetail } from '@/types/calendar';
import { OtherMonthScheduleFade } from '@/components/calendar/OtherMonthScheduleFade';
import { CalendarDayPopup } from '@/components/calendar/CalendarDayPopup';
import { useCalendarDayPopup } from '@/hooks/useCalendarDayPopup';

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
  className?: string;
}

function CalendarGrid({
  year,
  month,
  schedules = [],
  selectedDate,
  onSelectDate,
  onScheduleClick,
  onCrossMonthDateClick,
  className,
}: CalendarGridProps) {
  const cells = buildCalendarCells(year, month);
  const totalRows = cells.length / 7;

  const scheduleMap = buildScheduleMap(schedules, cells);
  const weeks = Array.from({ length: totalRows }, (_, row) => {
    const weekCells = cells.slice(row * 7, row * 7 + 7);
    return { weekCells, segments: layoutWeekSegments(schedules, weekCells) };
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isPopupVisible, popupState, openPopup, closePopup } = useCalendarDayPopup(
    wrapperRef,
    selectedDate,
  );

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <div className="bg-container-neutral overflow-hidden rounded-md">
        {/* Weekday header row */}
        <div className="border-line grid grid-cols-[repeat(7,minmax(92px,1fr))] border-b">
          {DAY_META.map((d, i) => (
            <div
              key={d.en}
              className={cn(
                'typo-caption2 flex h-[33px] items-center justify-center',
                DAY_HEADER_COLOR[i],
              )}
            >
              {d.ko}
            </div>
          ))}
        </div>

        {/* Date cells */}
        {weeks.map(({ weekCells, segments }, row) => (
          <div
            key={weekCells[0].dateStr}
            className="relative grid grid-cols-[repeat(7,minmax(92px,1fr))]"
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

              const handleCellClick = (e: React.MouseEvent<HTMLDivElement>) => {
                if (!cell.isCurrentMonth) {
                  if (!onCrossMonthDateClick) return;
                  flushSync(() => {
                    onCrossMonthDateClick(cell.dateStr, cell.year, cell.month);
                  });
                  // flushSync 이후 DOM은 새 달로 재렌더링됨.
                  // 새 달의 셀 element를 직접 쿼리해 위치를 계산한다.
                  const wrapper = wrapperRef.current;
                  if (!wrapper) return;
                  const newCellEl = wrapper.querySelector(
                    `[data-calendar-cell="${cell.dateStr}"]`,
                  ) as HTMLElement | null;
                  if (!newCellEl) return;
                  const newCells = buildCalendarCells(cell.year, cell.month);
                  const newIndex = newCells.findIndex((c) => c.dateStr === cell.dateStr);
                  if (newIndex === -1) return;
                  const newCol = newIndex % 7;
                  const newRow = Math.floor(newIndex / 7);
                  const newTotalRows = newCells.length / 7;
                  const [, m, d] = cell.dateStr.split('-');
                  openPopup({
                    dateStr: cell.dateStr,
                    formattedDate: `${Number(m)}월 ${Number(d)}일`,
                    row: newRow,
                    col: newCol,
                    totalRows: newTotalRows,
                    wRect: wrapper.getBoundingClientRect(),
                    cRect: newCellEl.getBoundingClientRect(),
                  });
                  return;
                }

                const isDeselect = selectedDate === cell.dateStr;
                onSelectDate?.(cell.dateStr);

                if (isDeselect) {
                  closePopup();
                  return;
                }

                const wrapper = wrapperRef.current;
                const cellEl = e.currentTarget;

                if (wrapper) {
                  const [, m, d] = cell.dateStr.split('-');
                  openPopup({
                    dateStr: cell.dateStr,
                    formattedDate: `${Number(m)}월 ${Number(d)}일`,
                    row,
                    col,
                    totalRows,
                    wRect: wrapper.getBoundingClientRect(),
                    cRect: cellEl.getBoundingClientRect(),
                  });
                }
              };

              return (
                <div
                  key={cell.dateStr}
                  data-calendar-cell={cell.dateStr}
                  onClick={handleCellClick}
                  className={cn(
                    'flex h-[80px] flex-col items-start justify-self-stretch overflow-hidden p-[6px]',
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
                      disabled={!cell.isCurrentMonth}
                      className={cn(
                        'flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-center transition-colors',
                        isTodayHighlighted || isSelected ? 'typo-caption1' : 'typo-caption2',
                        circleBg,
                        dateTextColor,
                        !circleBg &&
                          cell.isCurrentMonth &&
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
            <div className="pointer-events-none absolute inset-x-0 top-[34px] grid auto-rows-[20px] grid-cols-[repeat(7,minmax(92px,1fr))] gap-y-[2px]">
              {segments
                .filter((seg) => seg.lane < MAX_VISIBLE_TAGS)
                .map((seg) => (
                  <Tag
                    key={`${seg.schedule.type}-${seg.schedule.id}`}
                    variant={SCHEDULE_TAG_VARIANT[seg.schedule.type] ?? 'primary'}
                    className={cn(
                      'flex w-auto min-w-0 rounded-none py-[2px]',
                      seg.isStart && 'ml-[6px] rounded-l-[5px]',
                      seg.isEnd && 'mr-[6px] rounded-r-[5px]',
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
                endMarginClassName="mr-[6px]"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Day popup */}
      {isPopupVisible && popupState && (
        <div
          className="absolute z-10"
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
