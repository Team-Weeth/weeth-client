'use client';

import { useState } from 'react';
import ChatIcon from '@/assets/icons/chat.svg';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useScrollIntoView } from '@/hooks/useScrollIntoView';
import { useCommentEditForm } from '@/hooks/board/useCommentEditForm';
import { cn } from '@/lib/cn';
import { ActionMenu } from '@/components/board/ActionMenu';
import { LinkifiedText } from '@/components/board/LinkifiedText';
import { CommentAttachments } from './CommentAttachments';
import { useActiveEditId, useCommentEditActions } from '@/stores/useCommentEditStore';
import type { DisplayFile } from '@/types/board';
import type { CreatePostFile } from '@/types/file';
import { CommentDeleteDialog } from './CommentDeleteDialog';
import { CommentInput } from './CommentInput';
import { ReplyItem, type ReplyItemProps } from './ReplyItem';

interface CommentItemProps {
  id: number | string;
  className?: string;
  profileImage?: string;
  name: string;
  content: string;
  date: string;
  isAuthor?: boolean;
  isDeleted?: boolean;
  /** 화면을 연 뒤 내가 등록한 항목 여부. 등장 애니메이션 적용 */
  isNew?: boolean;
  imageFileUrls?: DisplayFile[];
  nonImageFileUrls?: DisplayFile[];
  replies?: ReplyItemProps[];
  replyOpen?: boolean;
  /** 답글 입력창이 열려있지 않을 때 true — 수정 시작 가능 여부 */
  canEdit?: boolean;
  onReplyToggle?: () => void;
  onReplySuccess?: () => void;
  onReplyDirtyChange?: (dirty: boolean) => void;
  onReply?: (value: string, files: CreatePostFile[]) => Promise<boolean> | boolean;
  onEdit?: (content: string, files: CreatePostFile[] | null) => Promise<boolean> | boolean;
  onDelete?: () => void;
}

function CommentItem({
  id,
  className,
  profileImage,
  name,
  content,
  date,
  isAuthor,
  isDeleted,
  isNew = false,
  imageFileUrls,
  nonImageFileUrls,
  replies,
  replyOpen = false,
  canEdit = true,
  onReplyToggle,
  onReplySuccess,
  onReplyDirtyChange,
  onReply,
  onEdit,
  onDelete,
}: CommentItemProps) {
  const activeEditId = useActiveEditId();
  const { startEdit, cancelEdit } = useCommentEditActions();
  const isEditing = activeEditId === id;

  const [deleteOpen, setDeleteOpen] = useState(false);
  // 첫 렌더에서는 본문이 움직이지 않도록 수정 모드를 거친 뒤에만 페이드 적용
  const [hasEdited, setHasEdited] = useState(false);
  const replyInputRef = useScrollIntoView<HTMLDivElement>(replyOpen);

  const {
    editingImageFiles,
    editingNonImageFiles,
    handleRemoveExistingFile,
    resetRemovedIds,
    buildFilesToSend,
  } = useCommentEditForm(imageFileUrls, nonImageFileUrls);

  const startEditing = () => {
    if (!canEdit || activeEditId !== null) return;
    resetRemovedIds();
    setHasEdited(true);
    startEdit(id);
  };

  const closeEditing = () => {
    resetRemovedIds();
    cancelEdit();
  };

  const handleReplySubmit = async (value: string, files: CreatePostFile[]) => {
    const ok = await onReply?.(value, files);
    return ok ?? true;
  };

  const handleReplySubmitSuccess = () => {
    onReplyDirtyChange?.(false);
    onReplySuccess?.();
  };

  const handleEditSubmit = async (value: string, newFiles: CreatePostFile[]) => {
    const ok = await onEdit?.(value, buildFilesToSend(newFiles));
    return ok ?? true;
  };

  return (
    <div
      className={cn(
        'flex flex-col',
        isNew &&
          'animate-in fade-in slide-in-from-top-1 duration-200 ease-out motion-reduce:animate-none',
        className,
      )}
    >
      <div className="flex items-start gap-[7px] self-stretch px-450 py-400">
        <div className="flex flex-1 flex-col gap-200">
          <div className="flex items-center gap-[5px]">
            <Avatar size={24}>
              <AvatarImage src={profileImage ?? undefined} alt={name} />
              <AvatarFallback />
            </Avatar>
            <span className="typo-sub3 text-text-strong">{name}</span>
          </div>
          {isEditing ? (
            <CommentInput
              className="animate-in fade-in mt-100 duration-150 motion-reduce:animate-none"
              defaultValue={content}
              draftTarget={`edit:${id}`}
              placeholder="댓글을 수정하세요"
              onSubmit={handleEditSubmit}
              onSubmitSuccess={closeEditing}
              onCancel={closeEditing}
              existingImageFiles={editingImageFiles}
              existingNonImageFiles={editingNonImageFiles}
              onRemoveExistingFile={handleRemoveExistingFile}
            />
          ) : (
            <div
              className={cn(
                'flex flex-col gap-200',
                hasEdited && 'animate-in fade-in duration-150 motion-reduce:animate-none',
              )}
            >
              <LinkifiedText
                text={content}
                className={cn(
                  'typo-body1 whitespace-pre-wrap',
                  isDeleted ? 'text-text-disabled' : 'text-text-normal',
                )}
              />
              <CommentAttachments
                imageFileUrls={imageFileUrls}
                nonImageFileUrls={nonImageFileUrls}
              />
              <p className="typo-caption2 text-text-alternative">{date}</p>
            </div>
          )}
        </div>
        {!isEditing && (
          <div className="flex gap-100">
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              className="size-6"
              onClick={onReplyToggle}
              aria-label="답글"
            >
              <Icon src={ChatIcon} size={16} className="text-icon-normal" />
            </Button>
            {isAuthor && !isDeleted && (
              <ActionMenu
                triggerVariant="secondary"
                triggerClassName="size-6"
                onEdit={startEditing}
                onDeleteSelect={() => setDeleteOpen(true)}
              />
            )}
          </div>
        )}
      </div>

      {replies && replies.length > 0 && (
        <div className="flex flex-col gap-200">
          {replies.map((reply) => (
            <ReplyItem key={reply.id} {...reply} />
          ))}
        </div>
      )}

      <CommentDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={() => {
          onDelete?.();
          setDeleteOpen(false);
        }}
      />

      {replyOpen && (
        <div
          ref={replyInputRef}
          className="animate-in fade-in slide-in-from-top-1 mt-200 mr-450 ml-[38px] duration-200 ease-out motion-reduce:animate-none"
        >
          <CommentInput
            placeholder="답글을 입력하세요"
            draftTarget={`reply:${id}`}
            onSubmit={handleReplySubmit}
            onSubmitSuccess={handleReplySubmitSuccess}
            onValueChange={(v) => onReplyDirtyChange?.(v.trim().length > 0)}
          />
        </div>
      )}
    </div>
  );
}

export { CommentItem, type CommentItemProps };
