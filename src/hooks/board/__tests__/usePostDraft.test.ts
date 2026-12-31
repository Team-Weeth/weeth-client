import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';

import { usePostDraft } from '@/hooks/board/usePostDraft';
import { usePostStore } from '@/stores/usePostStore';
import { useUserStore } from '@/stores/useUserStore';
import type { PostDetail } from '@/types/board';

const USER = { id: 1, name: '사용자', profileImageUrl: null };
const POST = {
  boardId: 3,
  title: '원본',
  content: '<p>원본</p>',
  fileUrls: [],
} as unknown as PostDetail;

function writePost(title: string, content = '<p>본문</p>') {
  act(() => {
    usePostStore.getState().setBoard(3);
    usePostStore.getState().setTitle(title);
    usePostStore.getState().setContent(content);
  });
}

describe('usePostDraft', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/club1/board/write');
    usePostStore.getState().reset();
    useUserStore.setState(USER);
  });

  function leaveAndReturn(unmount: () => void) {
    unmount();
    act(() => usePostStore.getState().reset());
  }

  it('작성 중 화면을 벗어났다 돌아오면 게시판·제목·본문을 복원한다', () => {
    const first = renderHook(() => usePostDraft());
    writePost('제목');
    leaveAndReturn(first.unmount);

    const { result } = renderHook(() => usePostDraft(), { wrapper: StrictMode });

    expect(usePostStore.getState()).toMatchObject({
      board: 3,
      title: '제목',
      content: '<p>본문</p>',
    });
    expect(result.current.draftContent).toBe('<p>본문</p>');
  });

  it('수정 화면은 원본 스냅샷을 유지한 채 수정하던 값을 복원한다', () => {
    window.history.replaceState(null, '', '/club1/board/edit/7');
    const initialize = () => usePostStore.getState().initFromDetail(POST);
    const first = renderHook(() => usePostDraft(initialize));
    act(() => usePostStore.getState().setTitle('수정본'));
    leaveAndReturn(first.unmount);

    renderHook(() => usePostDraft(initialize));

    expect(usePostStore.getState().title).toBe('수정본');
    expect(usePostStore.getState()._snapshot?.title).toBe('원본');
  });

  it('등록에 성공해 스토어가 비워지면 보존본도 삭제한다', () => {
    const { unmount } = renderHook(() => usePostDraft());
    writePost('제목');
    act(() => usePostStore.getState().reset());
    unmount();

    expect(renderHook(() => usePostDraft()).result.current.draftContent).toBeUndefined();
  });

  it('이탈을 확인하면 보존본을 삭제한다', () => {
    const first = renderHook(() => usePostDraft());
    writePost('제목');
    first.result.current.discardDraft();
    leaveAndReturn(first.unmount);

    expect(renderHook(() => usePostDraft()).result.current.draftContent).toBeUndefined();
  });

  it('이탈 확인 뒤 업로드가 끝나 스토어가 바뀌어도 다시 저장하지 않는다', () => {
    const first = renderHook(() => usePostDraft());
    writePost('제목');
    first.result.current.discardDraft();
    writePost('제목', '<p>본문</p><figure><img src="https://cdn/a.png"></figure>');
    leaveAndReturn(first.unmount);

    expect(sessionStorage).toHaveLength(0);
  });

  it('이탈을 확인한 뒤 이동이 3초 넘게 걸려도 버린 글을 다시 저장하지 않고, 새로 편집하면 보존한다', () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => usePostDraft());
    writePost('제목');
    sessionStorage.clear();
    result.current.discardDraft();
    act(() => jest.advanceTimersByTime(10_000));
    expect(sessionStorage).toHaveLength(0);

    writePost('제목 추가');
    jest.useRealTimers();
    expect(sessionStorage).toHaveLength(1);
  });

  it('업로드가 끝난 첨부만 복원하고 업로드 중이던 이미지는 본문에서도 제거한다', () => {
    const file = {
      id: 'done',
      fileName: 'a.png',
      fileUrl: 'https://cdn/a.png',
      storageKey: 'a.png',
      fileSize: 1,
      contentType: 'image/png',
      uploaded: true,
    };
    const first = renderHook(() => usePostDraft());
    act(() =>
      usePostStore
        .getState()
        .addFiles([file, { ...file, id: 'uploading', fileUrl: 'blob:x', uploaded: false }]),
    );
    writePost(
      '제목',
      '<figure><img src="https://cdn/a.png"></figure><figure><img src="blob:x"></figure>',
    );
    first.unmount();
    usePostStore.setState({ title: '', content: '', files: [] });

    renderHook(() => usePostDraft());

    expect(usePostStore.getState().files.map((f) => f.id)).toEqual(['done']);
    expect(usePostStore.getState().content).toBe('<figure><img src="https://cdn/a.png"></figure>');
  });

  it('다른 계정으로 돌아오면 복원하지 않고 보존본을 삭제한다', () => {
    const first = renderHook(() => usePostDraft());
    writePost('제목');
    leaveAndReturn(first.unmount);
    useUserStore.setState({ ...USER, id: 2 });

    expect(renderHook(() => usePostDraft()).result.current.draftContent).toBeUndefined();
    expect(sessionStorage).toHaveLength(0);
  });

  it('다른 화면의 보존본은 복원하지 않는다', () => {
    const first = renderHook(() => usePostDraft());
    writePost('제목');
    leaveAndReturn(first.unmount);
    window.history.replaceState(null, '', '/club2/board/write');

    expect(renderHook(() => usePostDraft()).result.current.draftContent).toBeUndefined();
  });
});
