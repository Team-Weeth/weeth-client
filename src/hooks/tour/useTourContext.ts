'use client';

import { useEffect } from 'react';
import { useTourActions } from '@/stores/useTourStore';

import type { TourContextId } from '@/tours/types';

/**
 * `active`인 동안 투어 컨텍스트를 등록. 투어 대상을 가진 모달이 열려 있을 때 호출해
 * 그 컨텍스트의 투어(`TourDefinition.context`)만 실행되게 함. 닫히거나 언마운트되면 해제
 */
function useTourContext(id: TourContextId, active: boolean) {
  const { enterContext, leaveContext } = useTourActions();

  useEffect(() => {
    if (!active) return;
    enterContext(id);
    return () => {
      leaveContext(id);
    };
  }, [active, enterContext, id, leaveContext]);
}

export { useTourContext };
