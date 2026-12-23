import { cn } from '@/lib/cn';
import { NO_SEARCH_RESULT_MESSAGE } from '@/constants/admin/schedule.constants';

interface CalendarNoSearchResultProps {
  visible: boolean;
  className?: string;
}

/** 달력 위에 겹쳐 표시하는 검색 결과 없음 안내. 안내 중에도 날짜를 누를 수 있도록 클릭은 달력으로 통과. 사라질 때도 페이드하도록 숨긴 채로 유지 */
// TODO: [디자인] 달력 검색 결과 없음 안내 시안 확정 필요 (WTH-128)
function CalendarNoSearchResult({ visible, className }: CalendarNoSearchResultProps) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 flex items-center justify-center p-400',
        className,
      )}
    >
      <div
        role="status"
        aria-hidden={!visible}
        className={cn(
          'border-line bg-background flex flex-col items-center gap-100 rounded-md border px-600 py-400 text-center shadow-sm',
          'transition-[opacity,visibility] motion-reduce:transition-none',
          visible
            ? 'visible opacity-100 duration-150 ease-out starting:opacity-0'
            : 'invisible opacity-0 duration-100 ease-in',
        )}
      >
        <p className="typo-sub3 text-text-normal">이 달에는 {NO_SEARCH_RESULT_MESSAGE}</p>
        <p className="typo-body2 text-text-alternative">
          다른 달의 일정은 달을 이동해 확인해 주세요
        </p>
      </div>
    </div>
  );
}

export { CalendarNoSearchResult, type CalendarNoSearchResultProps };
