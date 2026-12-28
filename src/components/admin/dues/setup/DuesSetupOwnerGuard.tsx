'use client';

import { useEffect } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';

import {
  DuesSetupStep1Skeleton,
  DuesSetupStep2Skeleton,
  DuesSetupStep3Skeleton,
  DuesSetupStep4Skeleton,
  DuesSetupStep5Skeleton,
} from '@/components/admin/dues/setup/components/DuesSetupStepSkeleton';
import { useDuesSetupActions, useDuesSetupOwnerKey } from '@/stores/useDuesSetupStore';
import { useUserId } from '@/stores/useUserStore';

const STEP_SKELETONS = {
  '1': DuesSetupStep1Skeleton,
  '2': DuesSetupStep2Skeleton,
  '3': DuesSetupStep3Skeleton,
  '4': DuesSetupStep4Skeleton,
  '5': DuesSetupStep5Skeleton,
};

function isSetupStep(step: string): step is keyof typeof STEP_SKELETONS {
  return step in STEP_SKELETONS;
}

interface DuesSetupOwnerGuardProps {
  children: React.ReactNode;
}

/**
 * 브라우저에 남은 회비 설정 입력값이 다른 계정·동아리에 채워지는 것을 방지
 * 단계 화면은 마운트 즉시 저장된 기수로 초안을 요청하므로, 소유자 확인 전에는 렌더링하지 않음
 */
function DuesSetupOwnerGuard({ children }: DuesSetupOwnerGuardProps) {
  const { clubId } = useParams<{ clubId: string }>();
  const step = usePathname().split('/').at(-1) ?? '1';
  const router = useRouter();
  const userId = useUserId();
  const ownerKey = useDuesSetupOwnerKey();
  const { claim } = useDuesSetupActions();

  const currentKey = userId === null ? null : `${userId}:${clubId}`;
  const isOwner = currentKey !== null && ownerKey === currentKey;

  useEffect(() => {
    if (currentKey === null || isOwner) return;
    claim(currentKey);
    // 값을 비우면 2단계부터는 조회할 기수가 없으므로 처음부터 시작
    if (step !== '1') router.replace(`/${clubId}/admin/dues/setup/1`);
  }, [claim, clubId, currentKey, isOwner, router, step]);

  if (!isOwner) {
    const StepSkeleton = STEP_SKELETONS[isSetupStep(step) ? step : '1'];
    return <StepSkeleton />;
  }

  return children;
}

export { DuesSetupOwnerGuard, type DuesSetupOwnerGuardProps };
