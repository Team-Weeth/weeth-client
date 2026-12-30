'use client';

import { useEffect, useRef, useState } from 'react';
import { waxGroupApi } from '@/lib/apis/waxGroup';
import { parseApiError } from '@/lib/error';
import {
  clearWaxGroupId,
  initialWaxGroups,
  removeLinkedWaxGroup,
  saveWaxGroupId,
  saveWaxGroupIdIfEmpty,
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

/** 그룹 이름 조회. 서버가 없는 그룹이라고 답하면 missing, 일시적인 실패면 group만 null */
async function lookUp(id: string): Promise<{ group: WaxGroup | null; missing: boolean }> {
  try {
    const response = await waxGroupApi.getRanking(id, waxDeviceToken());
    return { group: { id, name: response.data.data.group.name }, missing: false };
  } catch (error) {
    return { group: null, missing: parseApiError(error)?.status === 404 };
  }
}

/**
 * 이번 방문에서 함께 기록할 자유 그룹
 * 서버가 없는 그룹이라고 답할 때만 지우고, 일시적인 조회 실패에는 그대로 유지
 * 저장된 그룹이 있는데 다른 그룹 링크로 들어오면 바로 바꾸지 않고 invite로 알림
 */
export function useWaxGroup() {
  const [group, setGroup] = useState<CurrentGroup | null>(null);
  /** 바꿀지 물어볼, 링크로 초대받은 그룹 */
  const [invite, setInvite] = useState<WaxGroup | null>(null);

  /** 확인 응답이 늦게 와도 그사이 만든 그룹의 저장값을 덮어쓰지 않기 위한 현재 그룹 id */
  const selected = useRef<string | null>(null);

  /** 마지막으로 시작한 생성 요청과, 그중 지금 그룹으로 반영한 요청의 번호 */
  const lastRequest = useRef(0);
  const appliedRequest = useRef(0);

  /** 링크의 그룹을 쓸지 이미 정했는지. 뒤로 가면 링크가 남은 이전 기록으로 돌아가므로 그때도 제거 */
  const linkSettled = useRef(false);
  useEffect(() => {
    const onBack = () => {
      if (linkSettled.current) removeLinkedWaxGroup();
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);

  useEffect(() => {
    // 서버 렌더링 결과와 어긋나지 않도록 마운트 뒤에 주소와 저장소 확인
    const { linked, saved } = initialWaxGroups();
    const invited = linked && saved && linked !== saved ? linked : null;
    const id = invited ? saved : (linked ?? saved);
    if (!id) return;
    let cancelled = false;
    selected.current = id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 렌더 중에는 주소·저장소를 읽을 수 없는 서버 렌더링 화면
    setGroup({ id, source: linked === id ? 'link' : 'saved', name: null });

    async function confirmCurrent(currentId: string) {
      const { group: found, missing } = await lookUp(currentId);
      if (cancelled) return { missing };
      if (found) {
        // 확인하는 사이 새 그룹을 만들었으면 그 그룹 유지
        setGroup((current) =>
          current?.id === currentId ? { ...current, name: found.name } : current,
        );
        if (selected.current === currentId) saveWaxGroupId(currentId);
      } else if (missing) {
        clearWaxGroupId(currentId);
        setGroup((current) => (current?.id === currentId ? null : current));
        // 게임 안내 문구는 진입 화면에 가려지므로 토스트로 표시. 초대받은 그룹이 있으면 그 결과만 안내
        if (!invited) toastError('없거나 사라진 팀이에요.');
      } else {
        // 일시적인 실패였다면 다음 방문에서 다시 확인
        saveWaxGroupIdIfEmpty(currentId);
      }
      return { missing };
    }

    async function confirmInvite(currentId: string, invitedId: string) {
      const [current, { group: found, missing }] = await Promise.all([
        confirmCurrent(currentId),
        lookUp(invitedId),
      ]);
      // 확인하는 사이 새 그룹을 만들었으면 묻지 않음
      if (cancelled || selected.current !== currentId) return;
      if (!found) {
        toastError(
          missing
            ? '없거나 사라진 팀이에요.'
            : '초대받은 팀을 확인하지 못했어요. 링크를 다시 열어주세요.',
        );
      } else if (current.missing) {
        selected.current = found.id;
        saveWaxGroupId(found.id);
        setGroup({ ...found, source: 'link' });
      } else setInvite(found);
    }

    if (invited) void confirmInvite(id, invited);
    else void confirmCurrent(id);
    return () => {
      cancelled = true;
    };
  }, []);

  function dropLink() {
    linkSettled.current = true;
    removeLinkedWaxGroup();
  }

  /** 초대받은 그룹으로 바꿀지에 대한 답. 어느 쪽이든 새로고침해도 다시 묻지 않도록 주소에서 링크 제거 */
  function answerInvite(accepted: boolean) {
    if (invite && accepted) {
      selected.current = invite.id;
      saveWaxGroupId(invite.id);
      setGroup({ ...invite, source: 'link' });
    }
    dropLink();
    setInvite(null);
  }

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
    dropLink();
    saveWaxGroupId(created.id);
    setGroup({ ...created, source: 'saved' });
    setInvite(null);
    return true;
  }

  return { group, invite, answerInvite, startCreation, selectCreated };
}
