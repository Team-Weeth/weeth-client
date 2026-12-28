import { act, render, screen } from '@testing-library/react';

import { EditClientEditor } from '@/app/(private)/[clubId]/(main)/board/edit/[id]/EditClientEditor';
import { usePostStore } from '@/stores/usePostStore';
import { useUserStore } from '@/stores/useUserStore';
import type { PostDetail } from '@/types/board';

jest.mock('@/hooks/board/useWritableBoards', () => ({
  useWritableBoards: () => ({ writableItems: [] }),
}));
jest.mock('@/components/board', () => ({
  CategorySelector: () => null,
  PostEditorShell: (props: { initialContent?: string; draftContent?: string }) => (
    <output>{props.draftContent ?? props.initialContent}</output>
  ),
}));

const POST = {
  id: 7,
  boardId: 2,
  title: '제목',
  content: '<p>본문</p>',
  fileUrls: [
    {
      fileId: 3,
      fileName: '자료.pdf',
      fileUrl: 'https://files.example.com/POST/a.pdf',
      storageKey: 'POST/a.pdf',
      fileSize: 10,
      contentType: 'application/pdf',
    },
  ],
} as unknown as PostDetail;

describe('EditClientEditor', () => {
  beforeEach(() => {
    sessionStorage.clear();
    useUserStore.setState({ id: 1 });
  });

  it('본문에 없는 구버전 첨부를 붙인 본문으로 시작하고 변경으로 판정하지 않는다', () => {
    render(<EditClientEditor post={POST} />);

    expect(screen.getByRole('status')).toHaveTextContent('data-file-name="자료.pdf"');
    const { content, _snapshot } = usePostStore.getState();
    expect(content).toContain('data-file-name="자료.pdf"');
    expect(content).toBe(_snapshot?.content);
    expect(sessionStorage).toHaveLength(0);
  });

  it('수정하던 본문을 첨부와 함께 복원한다', () => {
    const { unmount } = render(<EditClientEditor post={POST} />);
    const edited = `<p>고침</p>${usePostStore.getState().content}`;
    act(() => usePostStore.getState().setContent(edited));
    unmount();

    render(<EditClientEditor post={POST} />);

    expect(screen.getByRole('status')).toHaveTextContent('고침');
    expect(screen.getByRole('status')).toHaveTextContent('data-file-name="자료.pdf"');
    expect(usePostStore.getState().files).toHaveLength(1);
  });
});
