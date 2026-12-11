import { trackGA } from '@/lib/analytics/ga';
import {
  trackCommentCreate,
  trackPostCreate,
  trackPostView,
  trackPostWriteStart,
} from '@/lib/analytics/boardEvents';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

const POST_CONTEXT = {
  clubId: 'club-1',
  boardId: 3,
  boardType: 'NOTICE',
  postId: 10,
} as const;

const POST_PARAMS = { club_id: 'club-1', board_id: 3, board_type: 'NOTICE', post_id: 10 };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('post events', () => {
  it.each([
    ['post_create', trackPostCreate],
    ['post_view', trackPostView],
  ] as const)('%s 에 동아리·게시판·게시글을 담는다', (name, track) => {
    track(POST_CONTEXT);

    expect(mockTrackGA).toHaveBeenCalledWith(name, POST_PARAMS);
  });

  it('게시판 종류를 모르면 board_type을 null로 보낸다', () => {
    trackPostView({ ...POST_CONTEXT, boardType: undefined });

    expect(mockTrackGA).toHaveBeenCalledWith('post_view', { ...POST_PARAMS, board_type: null });
  });
});

describe('trackPostWriteStart', () => {
  const WRITE_START_CONTEXT = { clubId: 'club-1', boardId: 3, boardType: 'NOTICE' } as const;
  const WRITE_START_PARAMS = { club_id: 'club-1', board_id: 3, board_type: 'NOTICE' };

  it('post_write_start 에 동아리·게시판을 담는다 (post_id 없음)', () => {
    trackPostWriteStart(WRITE_START_CONTEXT);

    expect(mockTrackGA).toHaveBeenCalledWith('post_write_start', WRITE_START_PARAMS);
  });

  it('게시판 종류를 모르면 board_type을 null로 보낸다', () => {
    trackPostWriteStart({ ...WRITE_START_CONTEXT, boardType: undefined });

    expect(mockTrackGA).toHaveBeenCalledWith('post_write_start', {
      ...WRITE_START_PARAMS,
      board_type: null,
    });
  });
});

describe('trackCommentCreate', () => {
  it.each([
    [undefined, false],
    [5, true],
  ])('parentCommentId=%p 이면 is_reply=%p', (parentCommentId, isReply) => {
    trackCommentCreate({ ...POST_CONTEXT, parentCommentId });

    expect(mockTrackGA).toHaveBeenCalledWith('comment_create', {
      ...POST_PARAMS,
      is_reply: isReply,
    });
  });
});
