import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';

interface ScheduleLoadErrorProps {
  message?: string;
  onRetry: () => void;
  className?: string;
}

/** 달력·수정 폼 자리에 표시하는 일정 조회 실패 안내. 다시 시도하면 조회 중 상태가 되어 스켈레톤으로 바뀜 */
// TODO: [디자인] 달력·수정 폼 조회 실패 화면 시안 확정 필요 (WTH-128)
function ScheduleLoadError({
  message = '일정을 불러오지 못했습니다.',
  onRetry,
  className,
}: ScheduleLoadErrorProps) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center gap-300', className)}
    >
      <p className="typo-body2 text-text-alternative">{message}</p>
      <Button variant="secondary" size="md" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}

export { ScheduleLoadError, type ScheduleLoadErrorProps };
