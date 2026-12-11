'use client';

import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';

function subscribeViewport(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', onChange);
  viewport?.addEventListener('scroll', onChange);
  window.addEventListener('resize', onChange);
  return () => {
    viewport?.removeEventListener('resize', onChange);
    viewport?.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

/** 키보드를 뺀 실제로 보이는 영역. 같은 값이면 같은 문자열이라 다시 그리지 않는다. */
function viewportSnapshot() {
  const viewport = window.visualViewport;
  return viewport ? `${viewport.offsetTop}:${viewport.height}` : '';
}

/**
 * 가운데 정렬(top 50% + translateY(-50%))된 고정 요소를 실제로 보이는 영역의 가운데에 두는 style.
 * 모바일 키보드가 올라오면 남은 영역 가운데로 옮기고 높이를 그 영역에 맞춰 줄인다(넘치면 요소 안에서 스크롤).
 * 키보드를 내리면 보이는 영역이 화면 전체로 돌아와 원래 가운데 자리로 돌아간다.
 * visualViewport가 없으면(서버 렌더 등) undefined를 돌려 원래 CSS 위치를 쓴다.
 *
 * @param margin 보이는 영역 위아래에 남길 여백의 합(px)
 */
export function useVisibleViewportCenter(margin = 32): CSSProperties | undefined {
  const snapshot = useSyncExternalStore(subscribeViewport, viewportSnapshot, () => '');
  if (!snapshot) return undefined;
  const [offsetTop, height] = snapshot.split(':').map(Number);
  return {
    top: offsetTop + height / 2,
    maxHeight: Math.max(0, height - margin),
  };
}
