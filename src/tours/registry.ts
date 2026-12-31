import { ADMIN_SCHEDULE_TOUR } from '@/tours/definitions/admin-schedule';
import { ADMIN_SCHEDULE_MOBILE_TOUR } from '@/tours/definitions/admin-schedule-mobile';
import { ADMIN_SCHEDULE_OVERVIEW_TOUR } from '@/tours/definitions/admin-schedule-overview';
import { ADMIN_SCHEDULE_OVERVIEW_MOBILE_TOUR } from '@/tours/definitions/admin-schedule-overview-mobile';
import { ADMIN_SESSION_RECURRENCE_TOUR } from '@/tours/definitions/admin-session-recurrence';

import type { ClubFeatures } from '@/flags/club-features/definitions';
import type { Role } from '@/types/user';
import type { TourDefinition, TourId, TourScope } from './types';

const TOUR_REGISTRY = {
  'admin-schedule': ADMIN_SCHEDULE_TOUR,
  'admin-schedule-overview': ADMIN_SCHEDULE_OVERVIEW_TOUR,
  'admin-session-recurrence': ADMIN_SESSION_RECURRENCE_TOUR,
  'admin-schedule-mobile': ADMIN_SCHEDULE_MOBILE_TOUR,
  'admin-schedule-overview-mobile': ADMIN_SCHEDULE_OVERVIEW_MOBILE_TOUR,
} satisfies Record<TourId, TourDefinition>;

/**
 * `Object.values`/`Object.entries` degrade to `{}`/`any[]` for `Record<never, X>` (TourId is
 * `never` until a tour is registered) — this gives callers a properly typed list regardless.
 */
function listRegisteredTours(): TourDefinition[] {
  return Object.values(TOUR_REGISTRY) as TourDefinition[];
}

/** `${userId}:${clubId}:${tourId}` — identifies "seen" independently per user, per club, per tour. */
function getTourSeenKey(userId: number | null, clubId: string, tourId: string): string {
  return `${userId ?? 'anonymous'}:${clubId}:${tourId}`;
}

interface SelectEligibleTourInput {
  scope: TourScope;
  pathname: string;
  role: Role | null;
  features: ClubFeatures;
  completed: Record<string, number>;
  isSuppressed: boolean;
  /** 뷰포트가 696px 이상인지 — `TourDefinition.viewport` 판정용 */
  isTabletUp: boolean;
  /** 지금 열려 있는 투어 컨텍스트(`TourDefinition.context`) */
  activeContexts: string[];
  /** 모달(ui/dialog·alert-dialog·Sheet·BottomSheet)이 하나라도 열려 있는지 — 열려 있으면 페이지 투어 보류 */
  hasOpenModal: boolean;
  /** 오늘 날짜('YYYY-MM-DD', KST) — `expiresAt` 판정용 */
  today: string;
  seenKeyFor: (tourId: string) => string;
}

/**
 * Pure, synchronous — see .claude/rules/tour.md ("Gating Matrix").
 * Takes the candidate tours explicitly (rather than reaching into TOUR_REGISTRY itself) so it stays
 * testable against fixtures — the real caller (useEligibleTour) passes listRegisteredTours().
 */
function selectEligibleTour(
  tours: TourDefinition[],
  input: SelectEligibleTourInput,
): TourDefinition | null {
  if (input.isSuppressed) return null;

  const candidates = tours
    .filter((tour) => tour.scope === input.scope)
    .filter((tour) => tour.match(input.pathname))
    .filter((tour) => !tour.roles || (input.role !== null && tour.roles.includes(input.role)))
    .filter((tour) => !tour.requiresFeature || input.features[tour.requiresFeature])
    .filter((tour) => !tour.viewport || (tour.viewport === 'tablet') === input.isTabletUp)
    .filter((tour) =>
      tour.context
        ? input.activeContexts.includes(tour.context)
        : input.activeContexts.length === 0 && !input.hasOpenModal,
    )
    .filter((tour) => !tour.expiresAt || input.today <= tour.expiresAt)
    .filter((tour) => (input.completed[input.seenKeyFor(tour.id)] ?? -1) < tour.version)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));

  return candidates.at(0) ?? null;
}

export {
  getTourSeenKey,
  listRegisteredTours,
  selectEligibleTour,
  TOUR_REGISTRY,
  type SelectEligibleTourInput,
};
