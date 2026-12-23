interface ScheduleCountProps {
  count: number;
  isPending: boolean;
}

/** 탭·필터의 일정 개수. 조회 중에 0으로 보여 일정이 없다고 오해하지 않도록 스켈레톤으로 대체 */
function ScheduleCount({ count, isPending }: ScheduleCountProps) {
  if (!isPending) return count;

  // 선택된 탭의 어두운 배경에서도 보이도록 글자색 기준으로 표시. 버튼 안이라 div인 Skeleton 대신 span 사용
  return (
    <span
      aria-hidden
      data-slot="skeleton"
      className="inline-block h-[1em] w-2 animate-pulse rounded-[2px] bg-current/20 align-middle"
    />
  );
}

export { ScheduleCount, type ScheduleCountProps };
