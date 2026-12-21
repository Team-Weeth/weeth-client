import { ADMIN_SCHEDULE_TOUR_EXPIRES_AT } from '@/tours/config';
import { tourSelector } from '@/tours/target';

import type { TourDefinition, TourTargetId } from '@/tours/types';
import type { Step } from 'react-joyride';

const ADMIN_SCHEDULE_OVERVIEW_TARGETS = {
  typeTabs: 'admin-schedule-overview.type-tabs',
  search: 'admin-schedule-overview.search',
} as const satisfies Record<string, TourTargetId<'admin-schedule-overview'>>;

const ADMIN_SCHEDULE_OVERVIEW_STEPS: Step[] = [
  {
    id: 'type-tabs',
    target: tourSelector(ADMIN_SCHEDULE_OVERVIEW_TARGETS.typeTabs),
    title: '일정 종류별로 관리',
    content:
      '탭을 바꿔 일반 일정과 정기모임(세션)을 따로 볼 수 있어요. 정기모임(세션)은 출석 관리와 연결돼요.',
    placement: 'bottom',
  },
  {
    id: 'search',
    target: tourSelector(ADMIN_SCHEDULE_OVERVIEW_TARGETS.search),
    title: '일정 찾기',
    content: '이번 달 일정을 검색할 수 있어요.',
    placement: 'bottom',
  },
];

const ADMIN_SCHEDULE_OVERVIEW_TOUR: TourDefinition<'admin-schedule-overview'> = {
  id: 'admin-schedule-overview',
  version: 1,
  scope: 'admin',
  priority: 20,
  match: (pathname) => pathname.endsWith('/admin/schedule/overview'),
  minViewport: 'tablet',
  expiresAt: ADMIN_SCHEDULE_TOUR_EXPIRES_AT,
  startDelayMs: 600,
  steps: ADMIN_SCHEDULE_OVERVIEW_STEPS,
};

export { ADMIN_SCHEDULE_OVERVIEW_TARGETS, ADMIN_SCHEDULE_OVERVIEW_TOUR };
