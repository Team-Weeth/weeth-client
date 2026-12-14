import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';

interface ScheduleDetailErrorNoticeProps {
  onRetry: () => void;
  /** 재조회 중에는 버튼을 비활성화해 중복 요청 방지 */
  isRetrying?: boolean;
  className?: string;
}

/** 상세 조회 실패 시 목록 데이터만 보이는 상태임을 알리는 안내 */
// TODO: [디자인] 일정 상세 조회 실패 안내 시안 확정 필요 (WTH-75)
function ScheduleDetailErrorNotice({
  onRetry,
  isRetrying = false,
  className,
}: ScheduleDetailErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        'bg-container-neutral-alternative flex items-center justify-between gap-300 rounded-md px-400 py-300',
        className,
      )}
    >
      <p className="typo-body2 text-text-alternative">상세 정보를 불러오지 못했습니다.</p>
      <Button
        variant="secondary"
        size="sm"
        className="shrink-0"
        disabled={isRetrying}
        onClick={onRetry}
      >
        다시 시도
      </Button>
    </div>
  );
}

export { ScheduleDetailErrorNotice, type ScheduleDetailErrorNoticeProps };
