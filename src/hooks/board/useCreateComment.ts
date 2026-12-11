import { trackCommentCreate } from '@/lib/analytics/boardEvents';
import { commentApi } from '@/lib/apis/comment';
import { useBoardTypeMap } from '@/stores/useBoardNavStore';
import { useClubId } from '@/stores/useClubStore';
import type { CreatePostFile } from '@/types/file';
import { useCommentMutation } from './useCommentMutation';

export function useCreateComment(boardId: number, postId: number) {
  const clubId = useClubId();
  const boardTypeMap = useBoardTypeMap();
  const mutation = useCommentMutation({
    boardId,
    postId,
    mutationFn: ({
      content,
      parentCommentId,
      files,
    }: {
      content: string;
      parentCommentId?: number;
      files: CreatePostFile[];
    }) => commentApi.create(postId, { content, files, parentCommentId }),
    successMessage: '댓글이 작성되었습니다.',
    errorMessage: '댓글 작성에 실패했습니다.',
    invalidatePostList: true,
  });

  const createComment = async (
    content: string,
    parentCommentId?: number,
    files: CreatePostFile[] = [],
  ): Promise<boolean> => {
    if (mutation.isPending) return false;
    try {
      await mutation.mutateAsync({ content, parentCommentId, files });
      if (clubId) {
        trackCommentCreate({
          clubId,
          boardId,
          boardType: boardTypeMap[boardId],
          postId,
          parentCommentId,
        });
      }
      return true;
    } catch {
      return false;
    }
  };

  return { createComment, isPending: mutation.isPending };
}
