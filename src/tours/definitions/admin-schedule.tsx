import { ADMIN_SCHEDULE_TOUR_EXPIRES_AT } from '@/tours/config';
import { tourSelector } from '@/tours/target';

import type { TourDefinition, TourTargetId } from '@/tours/types';
import type { Step } from 'react-joyride';

const ADMIN_SCHEDULE_TARGETS = {
  createButton: 'admin-schedule.create-button',
  calendar: 'admin-schedule.calendar',
  overviewLink: 'admin-schedule.overview-link',
} as const satisfies Record<string, TourTargetId<'admin-schedule'>>;

const ADMIN_SCHEDULE_STEPS: Step[] = [
  {
    id: 'create-button',
    target: tourSelector(ADMIN_SCHEDULE_TARGETS.createButton),
    title: '일정 만들기',
    content: '일반 일정과 정기모임(세션)을 여기서 만들 수 있어요.',
    placement: 'bottom',
  },
  {
    id: 'calendar',
    target: tourSelector(ADMIN_SCHEDULE_TARGETS.calendar),
    title: '한눈에 보는 이번 달',
    content:
      '일반 일정은 파란색, 정기모임(세션)은 초록색으로 구분돼요. 날짜를 누르면 그날 일정을 볼 수 있어요.',
    placement: 'auto',
  },
  {
    id: 'overview-link',
    target: tourSelector(ADMIN_SCHEDULE_TARGETS.overviewLink),
    title: '목록으로 관리하기',
    content: '일정 모아보기에서 일정을 목록으로 확인하고 수정할 수 있어요.',
    placement: 'left',
  },
];

const ADMIN_SCHEDULE_TOUR: TourDefinition<'admin-schedule'> = {
  id: 'admin-schedule',
  version: 1,
  scope: 'admin',
  priority: 10,
  match: (pathname) => pathname.endsWith('/admin/schedule'),
  minViewport: 'tablet',
  expiresAt: ADMIN_SCHEDULE_TOUR_EXPIRES_AT,
  startDelayMs: 600,
  steps: ADMIN_SCHEDULE_STEPS,
};

export { ADMIN_SCHEDULE_TARGETS, ADMIN_SCHEDULE_TOUR };
