import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CommentInput } from '@/components/board/Comment/CommentInput';
import { CommentDraftContext, useCommentDrafts } from '@/hooks/board/useCommentDrafts';
import { useUserStore } from '@/stores/useUserStore';

function Comments({ onSubmit }: { onSubmit?: () => boolean | Promise<boolean> }) {
  const [openTargets, setOpenTargets] = useState<string[]>([]);
  const { contextValue, discardReplies, discardAll } = useCommentDrafts(setOpenTargets);

  return (
    <CommentDraftContext value={contextValue}>
      <CommentInput placeholder="댓글" draftTarget="comment" onSubmit={onSubmit} />
      <button onClick={() => setOpenTargets(['reply:7'])}>답글 열기</button>
      <button onClick={() => setOpenTargets(['edit:8'])}>수정 열기</button>
      <button onClick={discardReplies}>답글 버리기</button>
      <button onClick={discardAll}>모두 버리기</button>
      {openTargets.includes('reply:7') && <CommentInput placeholder="답글" draftTarget="reply:7" />}
      {openTargets.includes('edit:8') && (
        <CommentInput
          placeholder="수정"
          defaultValue="원본"
          draftTarget="edit:8"
          onSubmit={onSubmit}
          onCancel={() => setOpenTargets([])}
        />
      )}
    </CommentDraftContext>
  );
}

describe('useCommentDrafts', () => {
  beforeEach(() => {
    sessionStorage.clear();
    useUserStore.setState({ id: 1 });
  });

  it('돌아오면 댓글과 답글 텍스트를 복원하고 답글 입력창을 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Comments />);
    await user.type(screen.getByPlaceholderText('댓글'), '새 댓글');
    await user.click(screen.getByText('답글 열기'));
    await user.type(screen.getByPlaceholderText('답글'), '새 답글');
    unmount();

    render(<Comments />);

    expect(screen.getByPlaceholderText('댓글')).toHaveValue('새 댓글');
    expect(await screen.findByPlaceholderText('답글')).toHaveValue('새 답글');
  });

  it('수정 중이던 댓글은 원본 대신 수정하던 값으로 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Comments />);
    await user.click(screen.getByText('수정 열기'));
    await user.type(screen.getByPlaceholderText('수정'), ' 추가');
    unmount();

    render(<Comments />);

    expect(await screen.findByPlaceholderText('수정')).toHaveValue('원본 추가');
  });

  it('등록에 성공하면 보존본을 삭제한다', async () => {
    const user = userEvent.setup();
    render(<Comments onSubmit={() => true} />);
    await user.type(screen.getByPlaceholderText('댓글'), '새 댓글');
    await user.click(screen.getByRole('button', { name: '댓글 전송' }));

    expect(sessionStorage).toHaveLength(0);
  });

  it('등록에 실패하면 보존본을 유지한다', async () => {
    const user = userEvent.setup();
    render(<Comments onSubmit={() => false} />);
    await user.type(screen.getByPlaceholderText('댓글'), '새 댓글');
    await user.click(screen.getByRole('button', { name: '댓글 전송' }));

    expect(sessionStorage).toHaveLength(1);
  });

  it('수정을 취소하면 보존본을 삭제한다', async () => {
    const user = userEvent.setup();
    render(<Comments />);
    await user.click(screen.getByText('수정 열기'));
    await user.type(screen.getByPlaceholderText('수정'), ' 추가');
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(sessionStorage).toHaveLength(0);
  });

  it('답글만 버리면 댓글은 유지하고, 모두 버리면 전부 삭제한다', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Comments />);
    await user.type(screen.getByPlaceholderText('댓글'), '새 댓글');
    await user.click(screen.getByText('답글 열기'));
    await user.type(screen.getByPlaceholderText('답글'), '새 답글');
    await user.click(screen.getByText('답글 버리기'));
    unmount();

    render(<Comments />);
    expect(screen.getByPlaceholderText('댓글')).toHaveValue('새 댓글');
    expect(screen.queryByPlaceholderText('답글')).not.toBeInTheDocument();

    await user.click(screen.getByText('모두 버리기'));
    expect(sessionStorage).toHaveLength(0);
  });

  it('저장 요청 중 취소하고 다시 편집하면, 앞선 요청이 성공해도 새 보존본을 유지한다', async () => {
    const user = userEvent.setup();
    let finish: (ok: boolean) => void = () => {};
    const onSubmit = () => new Promise<boolean>((resolve) => (finish = resolve));
    const { unmount } = render(<Comments onSubmit={onSubmit} />);
    await user.click(screen.getByText('수정 열기'));
    await user.type(screen.getByPlaceholderText('수정'), ' 추가');
    await user.click(screen.getByRole('button', { name: '저장' }));
    await user.click(screen.getByRole('button', { name: '취소' }));
    await user.click(screen.getByText('수정 열기'));
    await user.type(screen.getByPlaceholderText('수정'), ' 다시');
    await act(async () => finish(true));
    unmount();

    render(<Comments />);

    expect(await screen.findByPlaceholderText('수정')).toHaveValue('원본 다시');
  });
});
