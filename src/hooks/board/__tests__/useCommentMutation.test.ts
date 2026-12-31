import { renderHook, act, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { InternalAxiosRequestConfig } from 'axios';
import { useCommentMutation } from '@/hooks/board/useCommentMutation';
import { toast } from '@/stores/useToastStore';

jest.mock('@/stores', () => ({
  useClubId: jest.fn(() => 'club-1'),
}));

jest.mock('@/stores/useToastStore', () => ({
  toast: jest.fn(),
}));

const mockToast = toast as jest.Mock;

const CLUB_ID = 'club-1';
const BOARD_ID = 10;
const POST_ID = 42;

function makeAxiosError(code: number): AxiosError<{ code: number }> {
  return new AxiosError<{ code: number }>(
    'Request failed',
    String(code),
    {} as unknown as InternalAxiosRequestConfig,
    undefined,
    {
      data: { code },
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as unknown as InternalAxiosRequestConfig,
    },
  );
}

const defaultOptions = {
  boardId: BOARD_ID,
  postId: POST_ID,
  successMessage: '댓글이 작성되었습니다.',
  errorMessage: '댓글 작성에 실패했습니다.',
};

describe('useCommentMutation', () => {
  describe('onSuccess', () => {
    it('성공 시 successMessage로 success 토스트를 호출한다', async () => {
      const mockFn = jest.fn().mockResolvedValue(undefined);
      const queryClient = createQueryClient();
      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockToast).toHaveBeenCalledWith({
        title: '댓글이 작성되었습니다.',
        variant: 'success',
      });
    });

    it('상세 재조회가 끝난 뒤에 완료된다', async () => {
      const queryClient = createQueryClient();
      let finishRefetch: () => void = () => {};
      jest
        .spyOn(queryClient, 'invalidateQueries')
        .mockReturnValue(new Promise<void>((resolve) => (finishRefetch = resolve)));
      const { result } = renderHook(
        () =>
          useCommentMutation({
            ...defaultOptions,
            mutationFn: jest.fn().mockResolvedValue(undefined),
          }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(queryClient.invalidateQueries).toHaveBeenCalled());
      expect(result.current.isSuccess).toBe(false);

      await act(async () => finishRefetch());
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('재조회가 끝나지 않아도 대기 상한이 지나면 완료된다', async () => {
      const queryClient = createQueryClient();
      jest.spyOn(queryClient, 'invalidateQueries').mockReturnValue(new Promise<void>(() => {}));
      const { result } = renderHook(
        () =>
          useCommentMutation({
            ...defaultOptions,
            mutationFn: jest.fn().mockResolvedValue(undefined),
          }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true), { timeout: 3000 });
    });

    it('성공 시 detail 쿼리를 무효화한다', async () => {
      const mockFn = jest.fn().mockResolvedValue(undefined);
      const queryClient = createQueryClient();
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['posts', 'detail', CLUB_ID, BOARD_ID, POST_ID],
      });
    });

    it('invalidatePostList=true이면 posts·home 쿼리도 무효화한다', async () => {
      const mockFn = jest.fn().mockResolvedValue(undefined);
      const queryClient = createQueryClient();
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(
        () =>
          useCommentMutation({ ...defaultOptions, mutationFn: mockFn, invalidatePostList: true }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['posts', CLUB_ID] });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['home', 'recent-posts', CLUB_ID],
      });
    });

    it('invalidatePostList=false(기본값)이면 posts·home 쿼리를 무효화하지 않는다', async () => {
      const mockFn = jest.fn().mockResolvedValue(undefined);
      const queryClient = createQueryClient();
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['posts', CLUB_ID] });
      expect(invalidateSpy).not.toHaveBeenCalledWith({
        queryKey: ['home', 'recent-posts', CLUB_ID],
      });
    });
  });

  describe('onError', () => {
    it('알려진 에러 코드이면 COMMENT_ACTION_ERRORS 메시지로 error 토스트를 호출한다', async () => {
      const mockFn = jest.fn().mockRejectedValue(makeAxiosError(20500));
      const queryClient = createQueryClient();
      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(mockToast).toHaveBeenCalledWith({
        title: '존재하지 않는 댓글입니다.',
        variant: 'error',
      });
    });

    it('알려지지 않은 에러 코드이면 errorMessage로 error 토스트를 호출한다', async () => {
      const mockFn = jest.fn().mockRejectedValue(makeAxiosError(99999));
      const queryClient = createQueryClient();
      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(mockToast).toHaveBeenCalledWith({
        title: '댓글 작성에 실패했습니다.',
        variant: 'error',
      });
    });

    it('Axios 에러가 아니면 errorMessage로 error 토스트를 호출한다', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('network error'));
      const queryClient = createQueryClient();
      const { result } = renderHook(
        () => useCommentMutation({ ...defaultOptions, mutationFn: mockFn }),
        { wrapper: createWrapper(queryClient) },
      );

      act(() => {
        result.current.mutate({});
      });
      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(mockToast).toHaveBeenCalledWith({
        title: '댓글 작성에 실패했습니다.',
        variant: 'error',
      });
    });
  });
});
