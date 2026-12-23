import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';

interface CalendarScheduleDetailErrorProps {
  /** 삭제됐거나 볼 수 없는 일정인지. 참이면 다시 시도해도 같으므로 버튼을 표시하지 않음 */
  isUnavailable: boolean;
  isRetrying: boolean;
  onRetry: () => void;
  onClose: () => void;
  className?: string;
}

/** 일정 상세를 열 수 없을 때의 안내. 공유 링크로 들어와 일정 정보가 전혀 없는 경우 포함 */
// TODO: [디자인] 열 수 없는 일정 안내 화면 시안·문구 확정 필요 (WTH-128)
function CalendarScheduleDetailError({
  isUnavailable,
  isRetrying,
  onRetry,
  onClose,
  className,
}: CalendarScheduleDetailErrorProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex min-h-80 flex-col items-center justify-center gap-600 p-600 text-center',
        className,
      )}
    >
      <div className="flex flex-col gap-200 break-keep">
        <p className="typo-sub2 text-text-strong">
          {isUnavailable ? '일정을 열 수 없어요' : '일정을 불러오지 못했어요'}
        </p>
        <p className="typo-body2 text-text-alternative">
          {isUnavailable
            ? '삭제되었거나 이 동아리에 없는 일정이에요.'
            : '잠시 후 다시 시도해 주세요.'}
        </p>
      </div>
      <div className="flex gap-200">
        <Button variant="secondary" size="lg" onClick={onClose}>
          닫기
        </Button>
        {!isUnavailable && (
          <Button variant="primary" size="lg" disabled={isRetrying} onClick={onRetry}>
            다시 시도
          </Button>
        )}
      </div>
    </div>
  );
}

export { CalendarScheduleDetailError, type CalendarScheduleDetailErrorProps };
