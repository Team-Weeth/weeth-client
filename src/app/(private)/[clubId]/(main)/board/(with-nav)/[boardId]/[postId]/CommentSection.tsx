'use client';

import { useEffect, useState } from 'react';
import { useCommentEditActions, useActiveEditId } from '@/stores/useCommentEditStore';
import { Divider } from '@/components/ui/Divider';
import { CommentInput } from '@/components/board/Comment/CommentInput';
import { CommentItem } from '@/components/board/Comment/CommentItem';
import { CommentDirtyGuardDialog } from '@/components/board/CommentDirtyGuardDialog';
import { mapComment } from '@/lib/board';
import { useCreateComment } from '@/hooks/board/useCreateComment';
import { useUpdateComment } from '@/hooks/board/useUpdateComment';
import { useDeleteComment } from '@/hooks/board/useDeleteComment';
import { CommentDraftContext, useCommentDrafts } from '@/hooks/board/useCommentDrafts';
import { useReplyForm } from '@/hooks/board/useReplyForm';
import type { PostComment } from '@/types/board';

interface CommentSectionProps {
  boardId: number;
  postId: number;
  comments: PostComment[];
  canComment: boolean;
  currentUserId: number | null;
}

function CommentSection({
  boardId,
  postId,
  comments,
  canComment,
  currentUserId,
}: CommentSectionProps) {
  const { createComment } = useCreateComment(boardId, postId);
  const { updateComment } = useUpdateComment(boardId, postId);
  const { deleteComment } = useDeleteComment(boardId, postId);

  // 처음부터 있던 댓글은 움직이지 않게 하고, 이후 등록한 내 댓글만 등장 애니메이션을 주기 위한 기준
  const [initialCommentIds] = useState(
    () => new Set(comments.flatMap((c) => [c.id, ...c.children.map((child) => child.id)])),
  );

  const activeEditId = useActiveEditId();
  const { startEdit, cancelEdit } = useCommentEditActions();

  useEffect(() => {
    return () => cancelEdit();
  }, [cancelEdit]);

  const {
    activeReplyId,
    setIsReplyDirty,
    setIsCommentDirty,
    handleReplyToggle,
    forceCloseReply,
    switchGuardOpen,
    onSwitchConfirm,
    onSwitchCancel,
    navGuardOpen,
    onNavGuardConfirm,
    onNavGuardCancel,
  } = useReplyForm();

  const { contextValue, discardReplies, discardAll } = useCommentDrafts((targets) => {
    // 그 사이 삭제된 댓글을 수정 상태로 두면 닫을 입력창이 없어 다른 댓글의 답글·수정까지 막히므로 제외
    const existingIds = new Set(
      comments
        .map((comment) => mapComment(comment, currentUserId))
        .flatMap((comment) => [comment, ...comment.replies])
        .filter((comment) => !comment.isDeleted)
        .map((comment) => comment.id),
    );
    for (const target of targets) {
      const [kind, targetId] = target.split(':');
      const id = Number(targetId);
      if (!existingIds.has(id)) continue;
      if (kind === 'reply' && canComment) handleReplyToggle(id);
      if (kind === 'edit') startEdit(id);
    }
  });

  return (
    <CommentDraftContext value={contextValue}>
      <div id="comments" className="self-stretch px-450 pt-200 pb-400">
        <CommentInput
          placeholder={canComment ? '댓글을 입력하세요.' : '댓글을 작성할 수 없는 게시판입니다.'}
          draftTarget="comment"
          onSubmit={async (v, files) => createComment(v, undefined, files)}
          onValueChange={(v) => setIsCommentDirty(v.trim().length > 0)}
          disabled={!canComment}
        />
      </div>

      {comments.length > 0 && (
        <>
          <div className="self-stretch px-450">
            <Divider />
          </div>

          <div className="flex flex-col gap-200 self-stretch pb-400">
            {comments.map((comment) => {
              const mapped = mapComment(comment, currentUserId);
              return (
                <CommentItem
                  key={comment.id}
                  {...mapped}
                  isNew={mapped.isAuthor && !initialCommentIds.has(comment.id)}
                  replyOpen={activeReplyId === comment.id}
                  onReplyToggle={() => {
                    if (!canComment || activeEditId !== null) return;
                    handleReplyToggle(comment.id);
                  }}
                  canEdit={activeReplyId === null}
                  onReplySuccess={forceCloseReply}
                  onReplyDirtyChange={setIsReplyDirty}
                  replies={mapped.replies.map((reply) => ({
                    ...reply,
                    isNew: reply.isAuthor && !initialCommentIds.has(reply.id),
                    canEdit: activeReplyId === null,
                    onEdit: async (content, files) => updateComment(reply.id, content, files),
                    onDelete: () => deleteComment(reply.id),
                  }))}
                  onReply={async (content, files) => {
                    if (!canComment) return false;
                    return createComment(content, comment.id, files);
                  }}
                  onEdit={async (content, files) => updateComment(comment.id, content, files)}
                  onDelete={() => deleteComment(comment.id)}
                />
              );
            })}
          </div>
        </>
      )}

      <CommentDirtyGuardDialog
        open={switchGuardOpen}
        onConfirm={() => {
          discardReplies();
          onSwitchConfirm();
        }}
        onCancel={onSwitchCancel}
      />

      <CommentDirtyGuardDialog
        open={navGuardOpen}
        onConfirm={() => {
          discardAll();
          onNavGuardConfirm();
        }}
        onCancel={onNavGuardCancel}
      />
    </CommentDraftContext>
  );
}

export { CommentSection };
