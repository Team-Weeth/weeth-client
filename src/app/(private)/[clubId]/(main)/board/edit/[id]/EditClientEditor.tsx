'use client';

import { useEffect } from 'react';

import { CategorySelector, PostEditorShell } from '@/components/board';
import { usePostDraft } from '@/hooks/board/usePostDraft';
import { useWritableBoards } from '@/hooks/board/useWritableBoards';
import { buildEditInitialContent } from '@/lib/board/editInitialContent';
import { usePostStore } from '@/stores/usePostStore';
import type { PostDetail } from '@/types/board';

interface EditClientEditorProps {
  post: PostDetail;
}

function EditClientEditor({ post }: EditClientEditorProps) {
  // 본문에 없는 구버전 첨부를 에디터 노드로 붙이고, 업로드 주소를 응답 fileUrl로 맞춘 본문.
  // store 스냅샷도 같은 본문으로 잡아야 아무것도 안 바꿨을 때 변경으로 판정되지 않는다
  const initialContent = buildEditInitialContent(post.content, post.fileUrls);

  const { draftContent, discardDraft } = usePostDraft(() =>
    usePostStore.getState().initFromDetail({ ...post, content: initialContent }),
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
      initialContent={initialContent}
      draftContent={draftContent}
      onDiscardDraft={discardDraft}
      header={
        <CategorySelector items={writableItems} activeId={activeId} onItemSelect={setBoard} />
      }
    />
  );
}

export { EditClientEditor };
