import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { COMMENT_ACTION_ERRORS } from '@/constants/board/error';
import { toast } from '@/stores/useToastStore';
import { useClubId } from '@/stores';

// 재조회가 느리거나 실패해 재시도 중이어도 입력창이 오래 잠기지 않게 하는 대기 상한
const REFETCH_WAIT_LIMIT_MS = 1500;

interface UseCommentMutationOptions<TVariables> {
  boardId: number;
  postId: number;
  mutationFn: (variables: TVariables) => Promise<unknown>;
  successMessage: string;
  errorMessage: string;
  invalidatePostList?: boolean;
}

export function useCommentMutation<TVariables>({
  boardId,
  postId,
  mutationFn,
  successMessage,
  errorMessage,
  invalidatePostList = false,
}: UseCommentMutationOptions<TVariables>) {
  const queryClient = useQueryClient();
  const clubId = useClubId();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      const detailRefetch = queryClient.invalidateQueries({
        queryKey: ['posts', 'detail', clubId, boardId, postId],
      });
      if (invalidatePostList) {
        queryClient.invalidateQueries({ queryKey: ['posts', clubId] });
        queryClient.invalidateQueries({ queryKey: ['home', 'recent-posts', clubId] });
      }
      toast({ title: successMessage, variant: 'success' });

      // 입력창이 먼저 비워지고 댓글이 늦게 나타나는 빈 틈을 없애기 위해 재조회까지 대기
      let timer: ReturnType<typeof setTimeout> | undefined;
      const waitLimit = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, REFETCH_WAIT_LIMIT_MS);
      });
      await Promise.race([detailRefetch, waitLimit]);
      clearTimeout(timer);
    },
    onError: (error) => {
      const code = isAxiosError(error) ? error.response?.data?.code : undefined;
      const message = (code && COMMENT_ACTION_ERRORS[code]) || errorMessage;
      toast({ title: message, variant: 'error' });
    },
  });
}
