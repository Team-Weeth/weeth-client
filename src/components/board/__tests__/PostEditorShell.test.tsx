import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PostEditorShell } from '@/components/board/PostEditorShell';
import { usePostStore } from '@/stores/usePostStore';

jest.mock('next/dynamic', () => () => () => null);

describe('PostEditorShell 이탈 확인', () => {
  beforeEach(() => usePostStore.getState().reset());

  async function openLeaveDialog(onDiscardDraft: () => void) {
    const user = userEvent.setup();
    render(
      <PostEditorShell
        header={<a href="/club1/board">게시판</a>}
        onDiscardDraft={onDiscardDraft}
      />,
    );
    act(() => usePostStore.getState().setTitle('제목'));
    await user.click(screen.getByRole('link', { name: '게시판' }));
    return user;
  }

  it('나가기를 누르면 보존본을 삭제한다', async () => {
    const onDiscardDraft = jest.fn();
    const user = await openLeaveDialog(onDiscardDraft);
    await user.click(await screen.findByRole('button', { name: '나가기' }));

    expect(onDiscardDraft).toHaveBeenCalledTimes(1);
  });

  it('계속 작성을 누르면 보존본을 유지한다', async () => {
    const onDiscardDraft = jest.fn();
    const user = await openLeaveDialog(onDiscardDraft);
    await user.click(await screen.findByRole('button', { name: '계속 작성' }));

    expect(onDiscardDraft).not.toHaveBeenCalled();
  });
});
