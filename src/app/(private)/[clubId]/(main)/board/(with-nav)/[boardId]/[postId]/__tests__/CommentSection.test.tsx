import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CommentSection } from '@/app/(private)/[clubId]/(main)/board/(with-nav)/[boardId]/[postId]/CommentSection';
import { useCommentEditStore } from '@/stores/useCommentEditStore';
import { useUserStore } from '@/stores/useUserStore';
import type { PostComment } from '@/types/board';

jest.mock('@/hooks/board/useCreateComment', () => ({
  useCreateComment: () => ({ createComment: jest.fn(), isPending: false }),
}));
const mockUpdateComment = jest.fn();
jest.mock('@/hooks/board/useUpdateComment', () => ({
  useUpdateComment: () => ({ updateComment: mockUpdateComment }),
}));
jest.mock('@/hooks/board/useDeleteComment', () => ({
  useDeleteComment: () => ({ deleteComment: jest.fn() }),
}));

const COMMENT: PostComment = {
  id: 11,
  author: { id: 1, name: '사용자', profileImageUrl: '', role: 'USER' },
  content: '원본 댓글',
  time: '2026-12-20T10:00:00',
  fileUrls: [],
  children: [],
};

function renderSection(comments = [COMMENT]) {
  return render(
    <CommentSection boardId={2} postId={7} comments={comments} canComment currentUserId={1} />,
  );
}

describe('CommentSection 입력값 복원', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    sessionStorage.clear();
    useUserStore.setState({ id: 1 });
  });

  async function startEditing(user: ReturnType<typeof userEvent.setup>) {
    act(() => useCommentEditStore.getState().startEdit(11));
    await user.type(await screen.findByPlaceholderText('댓글을 수정하세요'), ' 추가');
  }

  it('작성 중이던 댓글과 답글을 복원하고 답글 입력창을 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderSection();
    await user.type(screen.getByPlaceholderText('댓글을 입력하세요.'), '새 댓글');
    await user.click(screen.getByRole('button', { name: '답글' }));
    await user.type(screen.getByPlaceholderText('답글을 입력하세요'), '새 답글');
    unmount();

    renderSection();

    expect(await screen.findByPlaceholderText('답글을 입력하세요')).toHaveValue('새 답글');
    expect(screen.getByPlaceholderText('댓글을 입력하세요.')).toHaveValue('새 댓글');
  });

  it('수정 중이던 댓글의 입력창을 다시 열고 수정하던 값을 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderSection();
    act(() => useCommentEditStore.getState().startEdit(11));
    await user.type(await screen.findByPlaceholderText('댓글을 수정하세요'), ' 추가');
    unmount();

    renderSection();

    expect(await screen.findByPlaceholderText('댓글을 수정하세요')).toHaveValue('원본 댓글 추가');
  });

  it.each([
    ['목록에서 사라졌으면', []],
    ['삭제된 댓글로 표시되면', [{ ...COMMENT, isDeleted: true }]],
  ])(
    '수정하던 댓글이 %s 입력창을 열지 않고 다른 댓글에 답글을 달 수 있다',
    async (_, remaining) => {
      const user = userEvent.setup();
      const { unmount } = renderSection();
      await startEditing(user);
      unmount();

      renderSection([...remaining, { ...COMMENT, id: 12 }]);

      expect(screen.queryByPlaceholderText('댓글을 수정하세요')).not.toBeInTheDocument();
      await user.click(screen.getAllByRole('button', { name: '답글' }).at(-1)!);
      expect(screen.getByPlaceholderText('답글을 입력하세요')).toBeInTheDocument();
    },
  );

  it.each([
    ['성공하면 보존본을 지운다', true, 0],
    ['실패하면 보존본을 유지한다', false, 1],
  ])('저장 요청 중 화면을 떠난 뒤 요청이 %s', async (_, isSaved, draftCount) => {
    const user = userEvent.setup();
    let finish: (ok: boolean) => void = () => {};
    mockUpdateComment.mockReturnValue(new Promise<boolean>((resolve) => (finish = resolve)));
    const { unmount } = renderSection();
    await startEditing(user);
    await user.click(screen.getByRole('button', { name: '저장' }));
    unmount();
    await act(async () => finish(isSaved));

    expect(sessionStorage).toHaveLength(draftCount);
  });
});
