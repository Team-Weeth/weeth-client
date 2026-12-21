import type { ClubFeatures } from '@/flags/club-features/definitions';
import type { Role } from '@/types/user';
import type { Step } from 'react-joyride';

/**
 * Union of ids that are actually registered in TOUR_REGISTRY and shipped to users.
 * A tour definition's own generic (below) is NOT constrained to this — see src/tours/examples/
 * for a reference implementation that is never registered.
 */
type TourId = 'admin-schedule' | 'admin-schedule-overview';

type TourScope = 'main' | 'admin';

/** `<tour-id>.<step-id>` — the attribute value and the selector both derive from this one literal. */
type TourTargetId<T extends string = string> = `${T}.${string}`;

interface TourDefinition<T extends string = string> {
  id: T;
  /** Bump when a tour's content changes so users who already saw it see it again. */
  version: number;
  scope: TourScope;
  /** Lower runs first. Must be unique across the registry. */
  priority: number;
  match: (pathname: string) => boolean;
  /** Empty/omitted allows every role. */
  roles?: Role[];
  requiresFeature?: keyof ClubFeatures;
  /**
   * `'tablet'`이면 뷰포트 696px 이상에서만 실행. 데스크톱 트리에만 대상이 있는 투어용 —
   * 모바일에서는 대상을 못 찾아 실패로 기록되고 매 진입마다 재시도되므로 미리 제외
   */
  minViewport?: 'tablet';
  /**
   * 마지막 노출일('YYYY-MM-DD', KST, 당일 포함). 새 기능 안내처럼 시간이 지나면 의미가 없는 투어용
   * 생략하면 기한 없이 노출
   */
  expiresAt?: string;
  /** Skeleton → content render buffer, in ms. */
  startDelayMs?: number;
  steps: Step[];
}

export type { TourDefinition, TourId, TourScope, TourTargetId };
