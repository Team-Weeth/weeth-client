'use client';

import { useEffect } from 'react';

import { CategorySelector, PostEditorShell } from '@/components/board';
import { usePostDraft } from '@/hooks/board/usePostDraft';
import { useWritableBoards } from '@/hooks/board/useWritableBoards';
import { usePostStore } from '@/stores/usePostStore';
import type { PostDetail } from '@/types/board';

interface EditClientEditorProps {
  post: PostDetail;
}

function EditClientEditor({ post }: EditClientEditorProps) {
  const { draftContent, discardDraft } = usePostDraft(() =>
    usePostStore.getState().initFromDetail(post),
  );

  // 보존본 구독이 먼저 해제돼야 하므로 usePostDraft 뒤에 선언
  useEffect(() => () => usePostStore.getState().reset(), []);

  const { writableItems } = useWritableBoards();

  const board = usePostStore((s) => s.board);
  const setBoard = usePostStore((s) => s.setBoard);

  const activeId = board ?? post.boardId;

  return (
    <PostEditorShell
      align="center"
      initialContent={post.content}
      draftContent={draftContent}
      onDiscardDraft={discardDraft}
      header={
        <CategorySelector items={writableItems} activeId={activeId} onItemSelect={setBoard} />
      }
    />
  );
}

export { EditClientEditor };
