import { useEffect, useRef, useState } from 'react';

import {
  hasPostChanges,
  removeLocalFileNodes,
  toPostDraft,
  type PostDraft,
} from '@/lib/board/postDraft';
import { notifyDraftRestored } from '@/lib/draft/notifyDraftRestored';
import { clearDraft, getDraftKey, readDraft, saveDraft } from '@/lib/draft/sessionDraft';
import { usePostStore } from '@/stores/usePostStore';

/** 이탈을 확인한 뒤 이동이 끝나기를 기다리는 시간. 지나도 화면에 남아 있으면 보존 재개 */
const DISCARD_SETTLE_MS = 3000;

/**
 * 로그인 만료 등으로 화면을 벗어나도 작성 중이던 게시글을 복원하는 훅
 * - `initialize`: 복원보다 먼저 실행할 스토어 초기화 (마운트 시 1회)
 * - 스토어를 비우는 언마운트 정리는 이 훅보다 뒤에 선언해야 보존본 유지
 */
function usePostDraft(initialize?: () => void) {
  const discardRef = useRef<() => void>(() => {});
  const notifiedRef = useRef(false);
  const [draftContent, setDraftContent] = useState<string>();

  // 계정 확인에 필요한 userId는 UserHydrator의 layout effect에서 채워지므로 passive effect에서 복원
  useEffect(() => {
    const key = getDraftKey('post');
    const draft = readDraft<PostDraft>(key);
    initialize?.();

    if (draft) {
      const content = removeLocalFileNodes(draft.content);
      usePostStore.getState().restoreDraft({ ...draft, content });
      setDraftContent(content);
      if (!notifiedRef.current) notifyDraftRestored();
      notifiedRef.current = true;
    }

    let resumeTimer: ReturnType<typeof setTimeout> | undefined;

    const persist = () => {
      // 이동 중에 끝난 업로드가 스토어를 바꿔 버린 글이 다시 저장되는 것 방지
      if (resumeTimer !== undefined) return;
      const state = usePostStore.getState();
      if (hasPostChanges(state)) saveDraft(key, toPostDraft(state));
      else clearDraft(key);
    };

    discardRef.current = () => {
      clearDraft(key);
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        resumeTimer = undefined;
        persist();
      }, DISCARD_SETTLE_MS);
    };

    const unsubscribe = usePostStore.subscribe(persist);
    return () => {
      unsubscribe();
      clearTimeout(resumeTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 시 1회만 실행
  }, []);

  return { draftContent, discardDraft: () => discardRef.current() };
}

export { usePostDraft };
