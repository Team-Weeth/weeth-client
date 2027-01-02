import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { findScrollContainer } from '@/utils/shared/findScrollContainer';

const STORAGE_KEY_PREFIX = 'scroll:admin-member:';

// 히스토리 항목마다 남기는 방문 ID. 목록을 여러 번 방문해도 위치가 섞이지 않고,
// 메뉴로 새로 들어온 항목에는 없어 뒤로가기와 구분 가능
const VISIT_ID_STATE_KEY = 'adminMemberListVisitId';

interface SavedScroll {
  listKey: string;
  tops: number[];
}

function readVisitId(): string | null {
  if (typeof window === 'undefined') return null;
  const visitId: unknown = window.history.state?.[VISIT_ID_STATE_KEY];
  return typeof visitId === 'string' ? visitId : null;
}

function readSavedScroll(listKey: string | null): number[] | null {
  const visitId = readVisitId();
  if (listKey === null || visitId === null) return null;
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY_PREFIX + visitId) ?? 'null',
    ) as SavedScroll | null;
    return saved?.listKey === listKey && Array.isArray(saved.tops) ? saved.tops : null;
  } catch {
    return null;
  }
}

/** 화면 폭과 보기 방식에 따라 스크롤 주체가 달라 후보를 모두 처리: 페이지, 카드 목록, 표 */
function getScrollElements(content: HTMLElement) {
  return [
    findScrollContainer(content.parentElement),
    content,
    content.querySelector<HTMLElement>('[data-slot="table-container"]'),
  ];
}

/**
 * 멤버 목록을 떠날 때 스크롤 위치를 저장하고, 뒤로가기나 새로고침으로 같은 목록에 돌아오면 복원
 *
 * @param listKey 목록 조건(주소). 저장한 조건과 같을 때만 복원하며, null이면 저장 안 함
 * @param ready   목록 데이터가 준비되어 스크롤할 높이가 확보됐는지 여부
 * @param loadedCount 불러온 멤버 수. 무한 스크롤 목록이 늘어나면 남은 위치까지 이어서 복원
 */
function useMemberListScrollRestoration(
  listKey: string | null,
  ready: boolean,
  loadedCount: number,
) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [initialListKey] = useState(listKey);
  const latestRef = useRef({ listKey, ready });
  const visitIdRef = useRef<string | null>(null);
  const [initialTops] = useState(() => readSavedScroll(listKey));
  // 마지막으로 복원한 위치. 복원이 끝났거나 사용자가 위로 스크롤하면 'done'
  const restoredTopsRef = useRef<number[] | 'done' | null>(null);

  useLayoutEffect(() => {
    latestRef.current = { listKey, ready };
  }, [listKey, ready]);

  // Strict Mode에서 effect가 다시 실행되면 표 스크롤도 초기화되므로 처음부터 다시 복원
  useEffect(() => {
    restoredTopsRef.current = null;
  }, []);

  // 표가 마운트될 때 스크롤을 맨 위로 되돌리므로(자식 effect), 그 뒤에 실행되는 부모 effect에서 복원
  useEffect(() => {
    const content = contentRef.current;
    const restoredTops = restoredTopsRef.current;
    if (!ready || !initialTops || !content || restoredTops === 'done') return;

    const elements = getScrollElements(content);
    const scrolledAway = restoredTops?.some(
      (top, index) => (elements[index]?.scrollTop ?? 0) < top - 1,
    );
    if (scrolledAway || listKey !== initialListKey) {
      restoredTopsRef.current = 'done';
      return;
    }

    elements.forEach((element, index) => {
      if (element) element.scrollTop = initialTops[index] ?? 0;
    });
    const tops = elements.map((element) => element?.scrollTop ?? 0);
    const reached = tops.every((top, index) => top >= (initialTops[index] ?? 0) - 1);
    restoredTopsRef.current = reached ? 'done' : tops;
  }, [ready, loadedCount, listKey, initialListKey, initialTops]);

  // 목록 조건을 바꾸면 히스토리 state가 새로 쓰이므로 주소가 바뀔 때마다 다시 표시
  useEffect(() => {
    visitIdRef.current ??=
      readVisitId() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    window.history.replaceState(
      { ...window.history.state, [VISIT_ID_STATE_KEY]: visitIdRef.current },
      '',
    );
  }, [listKey]);

  useLayoutEffect(() => {
    const save = () => {
      const content = contentRef.current;
      const visitId = visitIdRef.current;
      const latest = latestRef.current;
      if (!content || !visitId || !latest.ready || latest.listKey === null) return;
      const saved: SavedScroll = {
        listKey: latest.listKey,
        tops: getScrollElements(content).map((element) => element?.scrollTop ?? 0),
      };
      try {
        sessionStorage.setItem(STORAGE_KEY_PREFIX + visitId, JSON.stringify(saved));
      } catch {
        // 저장소를 쓸 수 없으면 복원 없이 동작
      }
    };

    // 새로고침이나 전체 로드로 떠날 때는 언마운트 정리가 실행되지 않으므로 별도로 저장
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  return contentRef;
}

export { useMemberListScrollRestoration };
