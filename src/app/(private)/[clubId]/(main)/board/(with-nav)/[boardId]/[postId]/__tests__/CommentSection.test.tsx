import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CommentSection } from '@/app/(private)/[clubId]/(main)/board/(with-nav)/[boardId]/[postId]/CommentSection';
import { useCommentEditStore } from '@/stores/useCommentEditStore';
import { useUserStore } from '@/stores/useUserStore';
import type { PostComment } from '@/types/board';

jest.mock('@/hooks/board/useCreateComment', () => ({
  useCreateComment: () => ({ createComment: jest.fn(), isPending: false }),
}));
jest.mock('@/hooks/board/useUpdateComment', () => ({
  useUpdateComment: () => ({ updateComment: jest.fn() }),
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

function renderSection() {
  return render(
    <CommentSection boardId={2} postId={7} comments={[COMMENT]} canComment currentUserId={1} />,
  );
}

describe('CommentSection 입력값 복원', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    sessionStorage.clear();
    useUserStore.setState({ id: 1 });
  });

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
});
