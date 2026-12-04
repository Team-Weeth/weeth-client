import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { ScheduleTag } from '@/components/admin/schedule/general/ScheduleTag';
import { ScheduleDeleteAlertDialog } from '@/components/admin/schedule/modal/ScheduleDeleteAlertDialog';
import { SCHEDULE_TYPE_LABEL } from '@/constants/admin/schedule.constants';
import type { Schedule } from '@/types/admin/schedule';
import { getDayLabel, getDayOfMonth, formatScheduleDateTime } from '@/utils/admin/scheduleUtils';
import { isSessionInProgress } from '@/utils/admin/sessionUtils';

interface MobileScheduleItemProps extends React.HTMLAttributes<HTMLElement> {
  schedule: Schedule;
  isLast?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** 일정 모아보기 모바일 목록 행. 데스크톱 행(ScheduleItem)과 태그·삭제 확인 다이얼로그를 공유한다. */
function MobileScheduleItem({
  className,
  schedule,
  isLast = false,
  onEdit,
  onDelete,
  ...props
}: MobileScheduleItemProps) {
  const day = getDayOfMonth(schedule.start);
  const dayLabel = getDayLabel(schedule.start);

  return (
    <article
      className={cn('border-line flex gap-300 p-400', !isLast && 'border-b', className)}
      {...props}
    >
      {/* Date column */}
      <div className="text-text-alternative flex w-12 shrink-0 flex-col items-center gap-100">
        <span className="typo-h3">{day ?? '-'}</span>
        <span className="typo-body2">{dayLabel}</span>
      </div>

      {/* Content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-200">
          <h3 className="typo-sub3 text-text-strong min-w-0 truncate">{schedule.title}</h3>
          <ScheduleTag variant="type" className="shrink-0">
            {SCHEDULE_TYPE_LABEL[schedule.type]}
          </ScheduleTag>
        </div>
        <div className="flex flex-col items-start gap-[6px] pt-200">
          <ScheduleTag icon="calendar">{formatScheduleDateTime(schedule.start)}</ScheduleTag>
          {schedule.location && <ScheduleTag icon="location">{schedule.location}</ScheduleTag>}
        </div>
        <div className="flex justify-end gap-200 pt-200">
          <Button variant="secondary" size="sm" className="text-text-strong" onClick={onEdit}>
            수정
          </Button>
          <ScheduleDeleteAlertDialog
            trigger={
              <Button variant="danger" size="sm">
                삭제
              </Button>
            }
            scheduleType={schedule.type}
            inProgress={
              schedule.type === 'SESSION' && isSessionInProgress(schedule.start, schedule.end)
            }
            onConfirm={() => onDelete?.()}
          />
        </div>
      </div>
    </article>
  );
}

export { MobileScheduleItem, type MobileScheduleItemProps };
