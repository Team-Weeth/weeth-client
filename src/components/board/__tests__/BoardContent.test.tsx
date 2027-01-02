import { act, render, screen, waitFor } from '@testing-library/react';
import { useParams } from 'next/navigation';

import { BoardContent } from '@/components/board/BoardContent';
import { apiClient } from '@/lib/apis/client';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/apis/client', () => ({ apiClient: { get: jest.fn() } }));

jest.mock('@/stores/useClubStore', () => ({
  useClubId: () => 'club-1',
}));

jest.mock('@/stores/useUserStore', () => ({
  useUserId: () => 1,
}));

jest.mock('@/hooks/board/useIntersectionObserver', () => ({
  useIntersectionObserver: () => ({ ref: { current: null }, isIntersecting: false }),
}));

// 본문 줄 수 측정이 jsdom에 없는 ResizeObserver를 사용하므로 제목만 렌더
jest.mock('@/components/board/PostCard/PostCardListContent', () => ({
  PostCardListContent: ({ title }: { title: string }) => <p>{title}</p>,
}));
jest.mock('@/components/board/PostActionMenu', () => ({ PostActionMenu: () => null }));
jest.mock('@/components/board/PostCard/PostCardActions', () => ({ PostCardActions: () => null }));

const PAGE_SIZE = 10;
const POST_HEIGHT = 200;

const getMock = jest.mocked(apiClient.get);
const scrollToMock = jest.fn();

function createPost(id: number) {
  return {
    id,
    boardId: 7,
    author: { id: 1, name: '작성자', profileImageUrl: null, role: 'USER' },
    title: `게시글 ${id}`,
    content: '본문',
    time: '2026-12-28T12:00:00',
    commentCount: 0,
    like: { isLiked: false, likeCount: 0 },
    fileUrls: [],
    isNew: false,
  };
}

function mockPages(pageCount: number, { failFrom = Infinity } = {}) {
  getMock.mockImplementation(async (_url, config) => {
    const number = (config?.params as { pageNumber: number }).pageNumber;
    if (number >= failFrom) throw new Error('다음 페이지 조회 실패');
    const content = Array.from({ length: PAGE_SIZE }, (_, i) =>
      createPost(number * PAGE_SIZE + i + 1),
    );
    return { data: { data: { content, number, last: number === pageCount - 1 } } };
  });
}

function setScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value });
}

function renderBoard(props: React.ComponentProps<typeof BoardContent>) {
  return render(<BoardContent {...props} />, { wrapper: createWrapper(createQueryClient()) });
}

/** 목록에서 스크롤을 내린 뒤 글로 이동한 상황 */
async function leaveBoardAt(top: number, props: React.ComponentProps<typeof BoardContent>) {
  const { unmount } = renderBoard(props);
  await screen.findByText('게시글 1');
  setScrollY(top);
  unmount();
  setScrollY(0);
}

describe('BoardContent 스크롤 복원', () => {
  beforeEach(() => {
    sessionStorage.clear();
    scrollToMock.mockClear();
    getMock.mockReset();
    window.scrollTo = scrollToMock;
    jest.mocked(useParams).mockReturnValue({ clubId: 'club-1' });
    // jsdom은 레이아웃을 계산하지 않으므로 렌더된 글 수로 문서 높이를 흉내
    Object.defineProperty(document.body, 'scrollHeight', {
      configurable: true,
      get: () => document.querySelectorAll('a[href*="/board/"]').length * POST_HEIGHT,
    });
    mockPages(3);
  });

  afterEach(() => {
    Reflect.deleteProperty(document.body, 'scrollHeight');
    setScrollY(0);
  });

  it.each([
    ['전체', null],
    ['개별 게시판', 7],
  ])('%s 탭에 돌아오면 보던 위치로 복원한다', async (_name, boardId) => {
    await leaveBoardAt(500, { boardId });

    renderBoard({ boardId });

    await waitFor(() =>
      expect(scrollToMock).toHaveBeenCalledWith({ top: 500, behavior: 'instant' }),
    );
    expect(screen.queryByText('게시글 11')).not.toBeInTheDocument();
  });

  it('첫 페이지보다 아래 위치는 다음 페이지를 불러온 뒤 복원한다', async () => {
    const top = PAGE_SIZE * POST_HEIGHT * 2;
    await leaveBoardAt(top, { boardId: null });

    renderBoard({ boardId: null });

    await waitFor(() => expect(scrollToMock).toHaveBeenCalledWith({ top, behavior: 'instant' }));
    expect(scrollToMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('게시글 21')).toBeInTheDocument();
  });

  it('복원 중 다음 페이지 요청이 실패하면 반복해서 요청하지 않는다', async () => {
    await leaveBoardAt(PAGE_SIZE * POST_HEIGHT * 2, { boardId: null });
    mockPages(3, { failFrom: 1 });
    getMock.mockClear();

    renderBoard({ boardId: null });

    expect(await screen.findByText('게시글을 불러오지 못했습니다')).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['다른 동아리', 'club-2', { boardId: null }],
    ['개별 게시판', 'club-1', { boardId: 7 }],
    ['내 글만 보기', 'club-1', { boardId: null, onlyCurrentUser: true }],
  ])('전체 탭의 위치를 %s 목록에 적용하지 않는다', async (_name, clubId, props) => {
    await leaveBoardAt(500, { boardId: null });
    jest.mocked(useParams).mockReturnValue({ clubId });

    const { unmount } = renderBoard(props);
    await screen.findByText('게시글 1');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(scrollToMock).not.toHaveBeenCalled();
    unmount();

    // 저장된 위치가 지워지지 않고 전체 탭에서 그대로 복원되는지 확인
    jest.mocked(useParams).mockReturnValue({ clubId: 'club-1' });
    renderBoard({ boardId: null });
    await waitFor(() =>
      expect(scrollToMock).toHaveBeenCalledWith({ top: 500, behavior: 'instant' }),
    );
  });
});
