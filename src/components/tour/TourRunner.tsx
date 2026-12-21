'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { ACTIONS, EVENTS, STATUS, useJoyride } from 'react-joyride';
import { useTourActions, useUserId } from '@/stores';
import { TOUR_BASE_OPTIONS, TOUR_LOCALE } from '@/tours/config';
import {
  trackTourCompleted,
  trackTourSkipped,
  trackTourStarted,
  trackTourStepFailed,
  trackTourStepViewed,
} from '@/tours/analytics';
import { getTourSeenKey } from '@/tours/registry';
import { TourArrow } from '@/components/tour/TourArrow';
import { DialogTourTooltip, TourTooltip } from '@/components/tour/TourTooltip';

import type { TourDefinition } from '@/tours/types';

interface TourRunnerProps {
  clubId: string;
  tour: TourDefinition;
}

function subscribeReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
}

/** The only place that imports react-joyride at runtime — see .claude/rules/tour.md. */
function TourRunner({ clubId, tour }: TourRunnerProps) {
  const userId = useUserId();
  const { markSeen, finish, saveProgress, clearProgress, getProgress } = useTourActions();
  const prefersReducedMotion = usePrefersReducedMotion();
  const tourKey = getTourSeenKey(userId, clubId, tour.id);
  const startedAtRef = useRef<number | null>(null);
  const viewedStepIdsRef = useRef<Set<string>>(new Set());

  const { controls, Tour, on } = useJoyride({
    continuous: true,
    steps: tour.steps,
    scrollToFirstStep: true,
    // 모달 안 대상(context 투어)은 모달의 포커스 가두기·body 클릭 차단을 넘어서야 함
    tooltipComponent: tour.context ? DialogTourTooltip : TourTooltip,
    arrowComponent: TourArrow,
    locale: TOUR_LOCALE,
    options: { ...TOUR_BASE_OPTIONS, scrollDuration: prefersReducedMotion ? 0 : 300 },
    styles: {
      spotlight: { stroke: 'var(--color-brand-primary)', strokeWidth: 2, fill: 'transparent' },
      // Radix 모달이 열리면 body에 pointer-events: none이 걸려 body 아래 투어 레이어도 클릭이 막힘
      ...(tour.context && {
        overlay: { pointerEvents: 'auto' },
        floater: { pointerEvents: 'auto' },
      }),
    },
    floatingOptions: {
      shiftOptions: { padding: 12 },
      autoUpdate: { animationFrame: !prefersReducedMotion },
    },
  });

  useEffect(() => {
    const unsubscribers = [
      on(EVENTS.TOUR_START, (data) => {
        // 모달 보류로 중단됐다가 재개된 경우 — 같은 실행으로 이어서 집계하고 시작 이벤트는 다시 보내지 않음
        const resumed = getProgress(tourKey);
        if (resumed) {
          startedAtRef.current = resumed.startedAt;
          viewedStepIdsRef.current = new Set(resumed.viewedStepIds);
          return;
        }
        const startedAt = Date.now();
        startedAtRef.current = startedAt;
        viewedStepIdsRef.current.clear();
        // 첫 툴팁 전에 중단돼도 재개 시 시작 이벤트를 다시 보내지 않도록 시작 시점부터 저장
        saveProgress(tourKey, { index: data.index, startedAt, viewedStepIds: [] });
        trackTourStarted({
          tourId: tour.id,
          tourVersion: tour.version,
          clubId,
          scope: tour.scope,
          stepCount: data.size,
        });
      }),
      on(EVENTS.TOOLTIP, (data) => {
        const stepId = data.step.id;
        if (!stepId) return;
        const isFirstView = !viewedStepIdsRef.current.has(stepId);
        viewedStepIdsRef.current.add(stepId);
        saveProgress(tourKey, {
          index: data.index,
          startedAt: startedAtRef.current ?? Date.now(),
          viewedStepIds: [...viewedStepIdsRef.current],
        });
        if (!isFirstView) return;
        trackTourStepViewed({
          tourId: tour.id,
          tourVersion: tour.version,
          clubId,
          scope: tour.scope,
          stepId,
          stepIndex: data.index,
        });
      }),
      on(EVENTS.TARGET_NOT_FOUND, (data) => {
        trackTourStepFailed({
          tourId: tour.id,
          tourVersion: tour.version,
          clubId,
          scope: tour.scope,
          stepId: data.step.id ?? 'unknown',
          reason: 'target_not_found',
        });
      }),
      on(EVENTS.TOUR_END, (data) => {
        clearProgress(tourKey);
        // 어떤 스텝도 못 띄웠다면(모든 대상이 TARGET_NOT_FOUND) seen으로 기록하지 않는다 —
        // 다음 기회(셀렉터 복구, 느린 렌더 등)에 다시 보여줄 수 있어야 한다.
        if (viewedStepIdsRef.current.size > 0) {
          markSeen(tourKey, tour.version);
        }

        // continuous 모드의 close 액션(오버레이 클릭/ESC)은 한 스텝씩만 넘긴다 — 마지막 스텝에서
        // 반복되면 FINISHED로 끝나지만 실제로는 사용자가 빠져나가려 한 것이다. 완료로 집계하지 않는다.
        const isGenuineCompletion =
          data.status === STATUS.FINISHED && data.action !== ACTIONS.CLOSE;

        if (isGenuineCompletion) {
          trackTourCompleted({
            tourId: tour.id,
            tourVersion: tour.version,
            clubId,
            scope: tour.scope,
            durationMs: Date.now() - (startedAtRef.current ?? Date.now()),
          });
        } else {
          trackTourSkipped({
            tourId: tour.id,
            tourVersion: tour.version,
            clubId,
            scope: tour.scope,
            stepId: data.step.id ?? 'unknown',
            stepIndex: data.index,
            origin: data.origin,
          });
        }
        finish();
      }),
    ];

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [clearProgress, clubId, finish, getProgress, markSeen, on, saveProgress, tour, tourKey]);

  useEffect(() => {
    // 보류됐다 재개되는 투어는 마지막으로 보던 단계부터 시작
    const resumeIndex = getProgress(tourKey)?.index ?? 0;
    const timeoutId = window.setTimeout(() => controls.start(resumeIndex), tour.startDelayMs ?? 0);
    return () => window.clearTimeout(timeoutId);
  }, [controls, getProgress, tour.startDelayMs, tourKey]);

  return Tour;
}

export { TourRunner, type TourRunnerProps };
