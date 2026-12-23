import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';

interface ScheduleDetailErrorNoticeProps {
  message?: string;
  onRetry: () => void;
  /** 재조회 중에는 버튼을 비활성화해 중복 요청 방지 */
  isRetrying?: boolean;
  className?: string;
}

/** 일정 상세 화면 안의 조회 실패 안내. 기본 문구는 목록 데이터만 보이는 상태(상세 조회 실패) 기준 */
// TODO: [디자인] 일정 상세 조회 실패 안내 시안 확정 필요 (WTH-75)
function ScheduleDetailErrorNotice({
  message = '상세 정보를 불러오지 못했습니다.',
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
      <p className="typo-body2 text-text-alternative break-keep">{message}</p>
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
