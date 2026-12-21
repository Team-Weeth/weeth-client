import { ADMIN_SCHEDULE_TOUR_EXPIRES_AT } from '@/tours/config';
import { tourSelector } from '@/tours/target';

import type { TourDefinition, TourTargetId } from '@/tours/types';
import type { Step } from 'react-joyride';

const ADMIN_SCHEDULE_MOBILE_TARGETS = {
  createButton: 'admin-schedule-mobile.create-button',
  calendar: 'admin-schedule-mobile.calendar',
  overviewLink: 'admin-schedule-mobile.overview-link',
} as const satisfies Record<string, TourTargetId<'admin-schedule-mobile'>>;

const ADMIN_SCHEDULE_MOBILE_STEPS: Step[] = [
  {
    id: 'create-button',
    target: tourSelector(ADMIN_SCHEDULE_MOBILE_TARGETS.createButton),
    title: '일정 만들기',
    content: '일반 일정과 정기모임(세션)을 여기서 만들 수 있어요.',
    placement: 'top',
    // 하단 고정 바 안의 대상
    isFixed: true,
  },
  {
    id: 'calendar',
    target: tourSelector(ADMIN_SCHEDULE_MOBILE_TARGETS.calendar),
    title: '한눈에 보는 이번 달',
    content:
      '일반 일정은 파란색, 정기모임(세션)은 초록색 점이에요. 날짜를 누르면 그날 일정을 볼 수 있어요.',
    // 달력이 화면 아래까지 차지해 위쪽 공간에만 배치 가능. 문구가 세 줄이 되면 화면 위로 잘림
    placement: 'top',
  },
  {
    id: 'overview-link',
    target: tourSelector(ADMIN_SCHEDULE_MOBILE_TARGETS.overviewLink),
    title: '목록으로 관리하기',
    content: '일정 모아보기에서 일정을 목록으로 확인하고 수정할 수 있어요.',
    placement: 'top',
    isFixed: true,
  },
];

/** 일정 관리 모바일 화면용. 데스크톱(`admin-schedule`)과 화면 구성·대상 위치가 달라 별도 투어로 분리 */
const ADMIN_SCHEDULE_MOBILE_TOUR: TourDefinition<'admin-schedule-mobile'> = {
  id: 'admin-schedule-mobile',
  version: 1,
  scope: 'admin',
  priority: 40,
  match: (pathname) => pathname.endsWith('/admin/schedule'),
  viewport: 'mobile',
  expiresAt: ADMIN_SCHEDULE_TOUR_EXPIRES_AT,
  startDelayMs: 600,
  steps: ADMIN_SCHEDULE_MOBILE_STEPS,
};

export { ADMIN_SCHEDULE_MOBILE_TARGETS, ADMIN_SCHEDULE_MOBILE_TOUR };
