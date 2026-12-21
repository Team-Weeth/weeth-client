'use client';

import { useEffect } from 'react';

import { CategorySelector, PostEditorShell } from '@/components/board';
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

  useEffect(() => {
    usePostStore.getState().initFromDetail({ ...post, content: initialContent });
    return () => {
      usePostStore.getState().reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  const { writableItems } = useWritableBoards();

  const board = usePostStore((s) => s.board);
  const setBoard = usePostStore((s) => s.setBoard);

  const activeId = board ?? post.boardId;

  return (
    <PostEditorShell
      align="center"
      initialContent={initialContent}
      header={
        <CategorySelector items={writableItems} activeId={activeId} onItemSelect={setBoard} />
      }
    />
  );
}

export { EditClientEditor };
