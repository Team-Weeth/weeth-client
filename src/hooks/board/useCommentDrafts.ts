import { createContext, use, useEffect, useRef, useState } from 'react';

import { clearDraft, getDraftKey, readDraft, saveDraft } from '@/lib/draft/sessionDraft';

/** 입력창 구분값. 새 댓글 / 답글 대상 댓글 / 수정 중인 댓글·답글 */
type CommentDraftTarget = 'comment' | `reply:${number | string}` | `edit:${number | string}`;

type CommentDrafts = Partial<Record<CommentDraftTarget, string>>;

interface CommentDraftContextValue {
  /** 복원할 값을 읽은 뒤에만 true */
  isReady: boolean;
  /** 복원 값을 한 번만 반환. 창을 닫았다 다시 열 때 재복원 방지 */
  consume: (target: CommentDraftTarget) => string | undefined;
  save: (target: CommentDraftTarget, value: string) => void;
  /** 저장에 성공한 값의 보존본 삭제. 요청 중 같은 항목을 다시 편집해 값이 바뀌었으면 유지 */
  clearSubmitted: (target: CommentDraftTarget, submitted: string) => void;
}

const CommentDraftContext = createContext<CommentDraftContextValue | null>(null);

function useCommentDraftContext() {
  return use(CommentDraftContext);
}

/**
 * 로그인 만료 등으로 화면을 벗어나도 작성 중이던 댓글을 복원하는 훅
 * - `onRestore`: 답글·수정 입력창을 다시 여는 콜백
 */
function useCommentDrafts(onRestore: (targets: CommentDraftTarget[]) => void) {
  const keyRef = useRef('');
  const draftsRef = useRef<CommentDrafts>({});
  const pendingRef = useRef<CommentDrafts>({});
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const key = getDraftKey('comment');
    keyRef.current = key;
    const drafts = readDraft<CommentDrafts>(key) ?? {};
    draftsRef.current = { ...drafts };
    pendingRef.current = { ...drafts };
    setIsReady(true);
    onRestore(Object.keys(drafts) as CommentDraftTarget[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 시 1회만 실행
  }, []);

  const persist = () => {
    if (Object.keys(draftsRef.current).length > 0) saveDraft(keyRef.current, draftsRef.current);
    else clearDraft(keyRef.current);
  };

  const consume = (target: CommentDraftTarget) => {
    const value = pendingRef.current[target];
    delete pendingRef.current[target];
    return value;
  };

  const save = (target: CommentDraftTarget, value: string) => {
    if (value.trim()) draftsRef.current[target] = value;
    else delete draftsRef.current[target];
    persist();
  };

  const clearSubmitted = (target: CommentDraftTarget, submitted: string) => {
    if (draftsRef.current[target] === submitted) save(target, '');
  };

  const discardReplies = () => {
    draftsRef.current = Object.fromEntries(
      Object.entries(draftsRef.current).filter(([target]) => !target.startsWith('reply:')),
    );
    persist();
  };

  const discardAll = () => {
    draftsRef.current = {};
    persist();
  };

  return { contextValue: { isReady, consume, save, clearSubmitted }, discardReplies, discardAll };
}

export { CommentDraftContext, useCommentDraftContext, useCommentDrafts, type CommentDraftTarget };
