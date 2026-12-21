'use client';

import { useEffect, useId } from 'react';
import { useTourActions } from '@/stores/useTourStore';

/**
 * 모달 콘텐츠 안에 두면 마운트된 동안 페이지 투어를 보류. 모달 래퍼(`DialogContent` 등)는 닫혀
 * 있어도 렌더링되므로, 열렸을 때만 마운트되는 Radix/vaul `Content`의 자식으로 둬야 함
 */
function TourModalHold() {
  const id = useId();
  const { holdForModal, releaseModalHold } = useTourActions();

  useEffect(() => {
    holdForModal(id);
    return () => {
      releaseModalHold(id);
    };
  }, [holdForModal, id, releaseModalHold]);

  return null;
}

export { TourModalHold };
