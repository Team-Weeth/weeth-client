'use client';

import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Tag } from '@/components/ui/tag';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip';
import { NO_SEARCH_RESULT_MESSAGE } from '@/constants/admin/schedule.constants';
import { UpcomingScheduleListSkeleton } from '@/components/admin/schedule/calendar/UpcomingScheduleListSkeleton';
import { SCHEDULE_DOT_COLOR } from '@/constants/calendar';
import ArrowRightIcon from '@/assets/icons/arrow_right.svg';
import { formatSessionDateParts } from '@/utils/shared/date';
import type { ScheduleDetail } from '@/types/calendar';

interface CalendarUpcomingPanelProps {
  schedules: ScheduleDetail[];
  isPending?: boolean;
  isError?: boolean;
  isSearching?: boolean;
  /** 없으면 실패 문구만 표시 */
  onRetry?: () => void;
  onScheduleClick?: (schedule: ScheduleDetail) => void;
  className?: string;
}

function CalendarUpcomingPanel({
  schedules,
  isPending = false,
  isError = false,
  isSearching = false,
  onRetry,
  onScheduleClick,
  className,
}: CalendarUpcomingPanelProps) {
  const emptyMessage = isError
    ? '일정을 불러오지 못했습니다.'
    : isSearching
      ? NO_SEARCH_RESULT_MESSAGE
      : '일정이 없습니다.';

  return (
    <div
      className={cn(
        'border-line bg-container-neutral flex w-full flex-col items-start gap-[14px] rounded-[15px] border px-400 py-450',
        className,
      )}
    >
      {/* Header */}
      <p className="typo-sub3 text-text-normal shrink-0">다가오는 일정</p>

      {/* Schedule list */}
      <div className="scrollbar-custom flex w-full flex-1 flex-col gap-[6px] overflow-y-auto">
        {isPending ? (
          <UpcomingScheduleListSkeleton role="status" aria-label="다가오는 일정을 불러오는 중" />
        ) : schedules.length === 0 ? (
          <div className="flex w-full flex-col items-center gap-200 py-500">
            <p className="typo-caption2 text-text-alternative text-center">{emptyMessage}</p>
            {isError && onRetry && (
              <Button variant="secondary" size="sm" onClick={onRetry}>
                다시 시도
              </Button>
            )}
          </div>
        ) : (
          schedules.map((schedule) => (
            <UpcomingItem
              key={`${schedule.type}-${schedule.id}`}
              schedule={schedule}
              onScheduleClick={onScheduleClick}
            />
          ))
        )}
      </div>
    </div>
  );
}

const SOFT_TAG_CLASS = 'rounded-sm bg-text-alternative/10 text-text-alternative';

interface UpcomingItemProps {
  schedule: ScheduleDetail;
  onScheduleClick?: (schedule: ScheduleDetail) => void;
}

function UpcomingItem({ schedule, onScheduleClick }: UpcomingItemProps) {
  const { day, weekday, time } = formatSessionDateParts(schedule.start);
  const dotColor = SCHEDULE_DOT_COLOR[schedule.type] ?? 'bg-brand-primary';

  return (
    <button
      type="button"
      onClick={() => onScheduleClick?.(schedule)}
      className="hover:bg-container-neutral-interaction flex w-full cursor-pointer items-center gap-[7px] rounded-sm py-200 pr-200 pl-[6px] transition-colors"
    >
      <div className="text-text-alternative flex w-700 shrink-0 flex-col items-center justify-center gap-100">
        <span className="typo-sub1">{day}</span>
        <span className="typo-caption2">{weekday}</span>
      </div>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col gap-200">
        {/* Title row */}
        <div className="flex items-center gap-[6px]">
          <span className={cn('size-[6px] shrink-0 rounded-full', dotColor)} />
          <span className="typo-button2 text-text-normal truncate">{schedule.title}</span>
        </div>

        {/* Tags row */}
        <div className="flex items-center gap-100">
          {schedule.location && <LocationTag location={schedule.location} />}
          <Tag className={cn(SOFT_TAG_CLASS, 'min-w-[70px] shrink-0 justify-center')}>{time}</Tag>
        </div>
      </div>

      {/* Forward icon */}
      <span className="flex size-500 shrink-0 items-center justify-center">
        <Icon src={ArrowRightIcon} size={10} className="text-icon-alternative" />
      </span>
    </button>
  );
}

function LocationTag({ location }: { location: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  // 잘리지 않은 장소는 같은 문구가 겹쳐 보이므로 말줄임된 경우에만 툴팁 표시
  const handleOpenChange = (nextOpen: boolean) => {
    const tag = ref.current;
    setOpen(nextOpen && tag !== null && tag.scrollWidth > tag.clientWidth);
  };

  return (
    <Tooltip open={open} onOpenChange={handleOpenChange}>
      <TooltipTrigger asChild>
        <Tag
          ref={ref}
          className={cn(SOFT_TAG_CLASS, 'desktop:max-w-[70px] block min-w-0 truncate')}
        >
          {location}
        </Tag>
      </TooltipTrigger>
      <TooltipContent variant="dark-sm" side="top" align="start">
        {location}
      </TooltipContent>
    </Tooltip>
  );
}

export { CalendarUpcomingPanel, type CalendarUpcomingPanelProps };
