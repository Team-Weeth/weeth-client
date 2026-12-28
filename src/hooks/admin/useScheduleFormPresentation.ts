'use client';

import { useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { SCHEDULE_SAVE_MUTATION_KEY } from '@/constants/admin/schedule.constants';
import { useIsTablet } from '@/hooks/useIsTablet';

/**
 * 생성·수정 폼을 페이지(모바일)로 띄울지 모달(태블릿 이상)로 띄울지 여부. 폭이 바뀌면 함께 전환
 * 저장 중에 폼이 다시 마운트되면 중복 저장을 막는 상태와 성공 후 닫기가 사라지므로, 요청이 끝난 뒤 전환
 */
function useIsScheduleFormInPage() {
  const isTablet = useIsTablet();
  const isSaving = useIsMutating({ mutationKey: SCHEDULE_SAVE_MUTATION_KEY }) > 0;
  const [isInPage, setIsInPage] = useState(!isTablet);

  if (!isSaving && isInPage === isTablet) setIsInPage(!isTablet);

  return isInPage;
}

export { useIsScheduleFormInPage };
