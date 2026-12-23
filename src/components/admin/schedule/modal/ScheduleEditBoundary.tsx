'use client';

import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { ScheduleLoadError } from '@/components/admin/schedule/general/ScheduleLoadError';
import { ScheduleEditErrorBoundary } from '@/components/admin/schedule/modal/ScheduleEditErrorBoundary';
import { SCHEDULE_TYPE_LABEL } from '@/constants/admin/schedule.constants';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { useClubId } from '@/stores';
import type { ScheduleType } from '@/types/admin/schedule';

interface ScheduleEditBoundaryProps {
  /** 수정할 일정이 정해지지 않았으면 null */
  scheduleId: number | null;
  scheduleType: ScheduleType;
  fallback: ReactNode;
  /** 조회 실패 안내를 제목·닫기 버튼이 있는 폼 틀에 담아 반환 */
  renderError: (notice: ReactNode) => ReactNode;
  children: ReactNode;
}

/**
 * 수정 폼의 Suspense·조회 실패 경계. 닫힐 때 폼 초기값 캐시를 제거해 다시 열 때 최신 값을 받은 뒤 채움.
 * 로딩 중에 닫으면 안쪽 폼은 마운트된 적이 없어 정리 코드가 실행되지 않으므로 경계 바깥에서 제거
 */
function ScheduleEditBoundary({
  scheduleId,
  scheduleType,
  fallback,
  renderError,
  children,
}: ScheduleEditBoundaryProps) {
  const clubId = useClubId();
  const queryClient = useQueryClient();
  const mountedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (scheduleId === null) return;
    const mountedId = `${clubId}-${scheduleType}-${scheduleId}`;
    mountedIdRef.current = mountedId;

    return () => {
      mountedIdRef.current = null;
      // Strict Mode의 재마운트에서 조회 중인 요청까지 지우지 않도록, 다시 마운트됐는지 확인한 뒤 제거
      queueMicrotask(() => {
        if (mountedIdRef.current === mountedId) return;
        const queryKey = adminQueryKeys.scheduleEditDetail(clubId, scheduleType, scheduleId);
        // 폭이 바뀌어 페이지와 모달이 서로 교체되면 새 폼이 같은 상세를 이어서 사용
        if (queryClient.getQueryCache().find({ queryKey })?.isActive()) return;
        queryClient.removeQueries({ queryKey });
      });
    };
  }, [queryClient, clubId, scheduleType, scheduleId]);

  const removeFailedDetail = () => {
    if (scheduleId === null) return;
    queryClient.removeQueries({
      queryKey: adminQueryKeys.scheduleEditDetail(clubId, scheduleType, scheduleId),
    });
  };

  return (
    <ScheduleEditErrorBoundary
      key={`${scheduleType}-${scheduleId}`}
      onReset={removeFailedDetail}
      renderError={(reset) =>
        renderError(
          <ScheduleLoadError
            message={`${SCHEDULE_TYPE_LABEL[scheduleType]} 정보를 불러오지 못했습니다.`}
            onRetry={reset}
            className="h-80"
          />,
        )
      }
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </ScheduleEditErrorBoundary>
  );
}

export { ScheduleEditBoundary, type ScheduleEditBoundaryProps };
