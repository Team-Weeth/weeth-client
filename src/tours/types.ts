import type { ClubFeatures } from '@/flags/club-features/definitions';
import type { Role } from '@/types/user';
import type { Step } from 'react-joyride';

/**
 * Union of ids that are actually registered in TOUR_REGISTRY and shipped to users.
 * A tour definition's own generic (below) is NOT constrained to this — see src/tours/examples/
 * for a reference implementation that is never registered.
 */
type TourId =
  | 'admin-schedule'
  | 'admin-schedule-overview'
  | 'admin-session-recurrence'
  | 'admin-schedule-mobile'
  | 'admin-schedule-overview-mobile';

type TourScope = 'main' | 'admin';

/** 투어 대상을 가진 모달 등, 열려 있는 동안만 해당 투어를 실행하는 UI 영역 */
type TourContextId = 'session-create';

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
   * `'tablet'`이면 뷰포트 696px 이상, `'mobile'`이면 696px 미만에서만 실행. 생략하면 폭과 무관
   * 한쪽 트리에만 대상이 있는 투어용 — 반대 폭에서는 대상을 못 찾아 실패로 기록되고
   * 매 진입마다 재시도되므로 미리 제외
   */
  viewport?: 'tablet' | 'mobile';
  /**
   * 모달 등 특정 UI가 열려 있을 때만 실행할 투어의 컨텍스트 id (`useTourContext`로 등록).
   * 컨텍스트가 하나라도 열려 있으면 컨텍스트 없는 페이지 투어는 실행하지 않음
   */
  context?: TourContextId;
  /**
   * 마지막 노출일('YYYY-MM-DD', KST, 당일 포함). 새 기능 안내처럼 시간이 지나면 의미가 없는 투어용
   * 생략하면 기한 없이 노출
   */
  expiresAt?: string;
  /** Skeleton → content render buffer, in ms. */
  startDelayMs?: number;
  steps: Step[];
}

export type { TourContextId, TourDefinition, TourId, TourScope, TourTargetId };
