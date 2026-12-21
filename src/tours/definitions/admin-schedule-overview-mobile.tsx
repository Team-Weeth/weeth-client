import { ADMIN_SCHEDULE_TOUR_EXPIRES_AT } from '@/tours/config';
import { tourSelector } from '@/tours/target';

import type { TourDefinition, TourTargetId } from '@/tours/types';
import type { Step } from 'react-joyride';

const ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS = {
  typeTabs: 'admin-schedule-overview-mobile.type-tabs',
  search: 'admin-schedule-overview-mobile.search',
} as const satisfies Record<string, TourTargetId<'admin-schedule-overview-mobile'>>;

const ADMIN_SCHEDULE_OVERVIEW_MOBILE_STEPS: Step[] = [
  {
    id: 'type-tabs',
    target: tourSelector(ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS.typeTabs),
    title: '일정 종류별로 관리',
    content:
      '탭을 바꿔 일반 일정과 정기모임(세션)을 따로 볼 수 있어요. 정기모임(세션)은 출석 관리와 연결돼요.',
    placement: 'bottom',
  },
  {
    id: 'search',
    target: tourSelector(ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS.search),
    title: '일정 찾기',
    content: '이번 달 일정을 검색할 수 있어요.',
    placement: 'bottom',
    // 누르면 헤더가 검색창으로 바뀌어 대상이 사라지므로 투어 중 조작 차단
    blockTargetInteraction: true,
  },
];

/** 일정 모아보기 모바일 화면용. 데스크톱(`admin-schedule-overview`)과 대상 요소가 달라 별도 투어로 분리 */
const ADMIN_SCHEDULE_OVERVIEW_MOBILE_TOUR: TourDefinition<'admin-schedule-overview-mobile'> = {
  id: 'admin-schedule-overview-mobile',
  version: 1,
  scope: 'admin',
  priority: 50,
  match: (pathname) => pathname.endsWith('/admin/schedule/overview'),
  viewport: 'mobile',
  expiresAt: ADMIN_SCHEDULE_TOUR_EXPIRES_AT,
  startDelayMs: 600,
  steps: ADMIN_SCHEDULE_OVERVIEW_MOBILE_STEPS,
};

export { ADMIN_SCHEDULE_OVERVIEW_MOBILE_TARGETS, ADMIN_SCHEDULE_OVERVIEW_MOBILE_TOUR };
