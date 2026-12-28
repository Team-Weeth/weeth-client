import { cn } from '@/lib/cn';
import type { CalendarCell, WeekScheduleSegment } from '@/utils/shared/calendar';

interface OtherMonthScheduleFadeProps {
  segments: WeekScheduleSegment[];
  weekCells: CalendarCell[];
  /** 일정이 끝나는 칸의 오른쪽 여백. 달력마다 다른 막대 여백과 맞춤 */
  endMarginClassName: string;
}

/**
 * 다른 달 칸의 일정 막대를 날짜 숫자처럼 연하게 표시. 막대와 같은 그리드 안에서 막대 뒤에 렌더링.
 * 두 달에 걸친 막대는 다른 달 칸만 연해지도록, 막대 투명도 대신 칸 단위로 배경색을 덮음
 */
function OtherMonthScheduleFade({
  segments,
  weekCells,
  endMarginClassName,
}: OtherMonthScheduleFadeProps) {
  return segments.flatMap((seg) =>
    weekCells.map((cell, col) => {
      const lastCol = seg.startCol + seg.span - 1;
      if (cell.isCurrentMonth || col < seg.startCol || col > lastCol) return null;
      return (
        <div
          key={`${seg.schedule.type}-${seg.schedule.id}-${cell.dateStr}`}
          data-testid="other-month-fade"
          className={cn(
            'bg-container-neutral/50',
            seg.isStart && col === seg.startCol && 'ml-[6px]',
            seg.isEnd && col === lastCol && endMarginClassName,
          )}
          style={{ gridColumn: col + 1, gridRow: seg.lane + 1 }}
        />
      );
    }),
  );
}

export { OtherMonthScheduleFade, type OtherMonthScheduleFadeProps };
