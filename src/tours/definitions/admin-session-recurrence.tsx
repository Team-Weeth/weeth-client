import { ADMIN_SCHEDULE_TOUR_EXPIRES_AT } from '@/tours/config';
import { tourSelector } from '@/tours/target';

import type { TourDefinition, TourTargetId } from '@/tours/types';
import type { Step } from 'react-joyride';

const ADMIN_SESSION_RECURRENCE_TARGETS = {
  recurrence: 'admin-session-recurrence.recurrence',
} as const satisfies Record<string, TourTargetId<'admin-session-recurrence'>>;

const ADMIN_SESSION_RECURRENCE_STEPS: Step[] = [
  {
    id: 'recurrence',
    target: tourSelector(ADMIN_SESSION_RECURRENCE_TARGETS.recurrence),
    title: '반복 정기모임(세션) 만들기',
    content:
      '반복 주기를 고르면 회차가 자동으로 만들어져요. 반복 종료일은 일정 종료일 이후, 시작일로부터 1년 안으로 정할 수 있어요.',
    placement: 'auto',
    // 대상이 고정 위치 모달 안에 있어 페이지 스크롤과 무관하게 배치
    isFixed: true,
    // 드롭다운 메뉴(z-90)가 투어 오버레이(z-110) 아래에 열리므로 투어 중에는 대상 조작 차단
    blockTargetInteraction: true,
  },
];

/** 세션 생성 모달이 열려 있을 때만 실행 (`session-create-modal` 컨텍스트) */
const ADMIN_SESSION_RECURRENCE_TOUR: TourDefinition<'admin-session-recurrence'> = {
  id: 'admin-session-recurrence',
  version: 1,
  scope: 'admin',
  priority: 30,
  // 세션 생성 모달은 일정 관리·모아보기 두 페이지에서 열림
  match: (pathname) => /\/admin\/schedule(\/overview)?$/.test(pathname),
  minViewport: 'tablet',
  context: 'session-create-modal',
  expiresAt: ADMIN_SCHEDULE_TOUR_EXPIRES_AT,
  startDelayMs: 600,
  steps: ADMIN_SESSION_RECURRENCE_STEPS,
};

export { ADMIN_SESSION_RECURRENCE_TARGETS, ADMIN_SESSION_RECURRENCE_TOUR };
