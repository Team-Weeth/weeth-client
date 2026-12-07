import { trackGA } from '@/lib/analytics/ga';

import type { BoardType } from '@/types/board';

/** 게시판 이벤트 공통 컨텍스트. 게시판 종류는 사이드 네비 로딩 전이면 알 수 없다. */
interface BoardEventContext {
  clubId: string;
  boardId: number;
  boardType: BoardType | undefined;
}

interface PostEventContext extends BoardEventContext {
  postId: number;
}

interface CommentCreateEvent extends PostEventContext {
  parentCommentId?: number;
}

function toPostParams({ clubId, boardId, boardType, postId }: PostEventContext) {
  return { club_id: clubId, board_id: boardId, board_type: boardType ?? null, post_id: postId };
}

/** 게시글 작성 시작(에디터 진입). post_create와 비교해 작성 이탈 지점을 본다. */
export function trackPostWriteStart({ clubId, boardId, boardType }: BoardEventContext) {
  trackGA('post_write_start', {
    club_id: clubId,
    board_id: boardId,
    board_type: boardType ?? null,
  });
}

/** 게시글 작성 성공 */
export function trackPostCreate(context: PostEventContext) {
  trackGA('post_create', toPostParams(context));
}

/** 댓글·답글 작성 성공. 수정·삭제와 훅을 공유하므로 작성 훅에서만 호출한다. */
export function trackCommentCreate({ parentCommentId, ...context }: CommentCreateEvent) {
  trackGA('comment_create', { ...toPostParams(context), is_reply: parentCommentId !== undefined });
}

/** 게시글 상세 조회 */
export function trackPostView(context: PostEventContext) {
  trackGA('post_view', toPostParams(context));
}
