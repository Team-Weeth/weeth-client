'use client';

import { useEffect, useRef, useState } from 'react';
import { waxGroupApi } from '@/lib/apis/waxGroup';
import { parseApiError } from '@/lib/error';
import {
  clearWaxGroupId,
  initialWaxGroup,
  removeLinkedWaxGroup,
  saveWaxGroupId,
  type WaxGroupSource,
} from '@/lib/minigame/waxGroup';
import { waxDeviceToken } from '@/lib/minigame/waxIdentity';
import { toastError } from '@/stores/useToastStore';
import type { WaxGroup } from '@/types/wax';

interface CurrentGroup {
  id: string;
  source: WaxGroupSource;
  /** 서버에서 확인하기 전이나 조회에 실패했을 때는 null */
  name: string | null;
}

/**
 * 이번 방문에서 함께 기록할 자유 그룹
 * 서버가 없는 그룹이라고 답할 때만 지우고, 일시적인 조회 실패에는 그대로 유지
 */
export function useWaxGroup() {
  const [group, setGroup] = useState<CurrentGroup | null>(null);

  /** 확인 응답이 늦게 와도 그사이 만든 그룹의 저장값을 덮어쓰지 않기 위한 현재 그룹 id */
  const selected = useRef<string | null>(null);

  /** 마지막으로 시작한 생성 요청과, 그중 지금 그룹으로 반영한 요청의 번호 */
  const lastRequest = useRef(0);
  const appliedRequest = useRef(0);

  useEffect(() => {
    // 서버 렌더링 결과와 어긋나지 않도록 마운트 뒤에 주소와 저장소 확인
    const initial = initialWaxGroup();
    if (!initial) return;
    let cancelled = false;
    selected.current = initial.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 렌더 중에는 주소·저장소를 읽을 수 없는 서버 렌더링 화면
    setGroup({ ...initial, name: null });
    waxGroupApi
      .getRanking(initial.id, waxDeviceToken())
      .then((response) => {
        if (cancelled) return;
        const { name } = response.data.data.group;
        // 확인하는 사이 새 그룹을 만들었으면 그 그룹 유지
        setGroup((current) => (current?.id === initial.id ? { ...current, name } : current));
        if (selected.current === initial.id) saveWaxGroupId(initial.id);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (parseApiError(error)?.status !== 404) {
          // 일시적인 실패였다면 다음 방문에서 다시 확인
          if (selected.current === initial.id) saveWaxGroupId(initial.id);
          return;
        }
        clearWaxGroupId(initial.id);
        setGroup((current) => (current?.id === initial.id ? null : current));
        // 게임 안내 문구는 진입 화면에 가려지므로 토스트로 표시
        toastError('없거나 사라진 팀이에요.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** 생성 요청을 보내기 직전에 호출. 반환한 번호를 selectCreated에 전달 */
  function startCreation() {
    lastRequest.current += 1;
    return lastRequest.current;
  }

  /** 만든 그룹 선택. 더 나중에 시작한 요청이 이미 반영됐으면 늦게 온 응답은 무시하고 false 반환 */
  function selectCreated(created: WaxGroup, request: number) {
    if (request < appliedRequest.current) return false;
    appliedRequest.current = request;
    selected.current = created.id;
    removeLinkedWaxGroup();
    saveWaxGroupId(created.id);
    setGroup({ ...created, source: 'saved' });
    return true;
  }

  return { group, startCreation, selectCreated };
}
