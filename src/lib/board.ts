import { formatShortDateTime } from '@/lib/formatTime';
import type {
  FileItem,
  DisplayFile,
  PostComment,
  MappedComment,
  BoardNavItem,
} from '@/types/board';
import type { CreatePostFile } from '@/types/file';

function toCreatePostFile(f: DisplayFile): CreatePostFile | null {
  return f.storageKey !== undefined && f.fileSize !== undefined && f.contentType !== undefined
    ? {
        fileName: f.fileName,
        storageKey: f.storageKey,
        fileSize: f.fileSize,
        contentType: f.contentType,
      }
    : null;
}

function toDisplayFile(file: FileItem): DisplayFile {
  return {
    id: file.fileId,
    fileName: file.fileName,
    fileUrl: file.fileUrl,
    storageKey: file.storageKey,
    fileSize: file.fileSize,
    contentType: file.contentType,
  };
}

function isImageFileByType(contentType: string): boolean {
  return contentType.startsWith('image/');
}

/**
 * 저장 키 형식(`{uuid}_원본파일명`, `{8자리 hex}_원본파일명`)의 접두사를 제거한다.
 * 원본 파일명 자체에 포함된 언더바(`Leets(8)D_9주차.pdf`)는 보존해야 하므로
 * 첫 언더바가 아니라 UUID/hex 형태의 접두사만 제거한다.
 */
const UUID_PREFIX_PATTERN =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{8})_/i;

function stripUuidPrefix(fileName: string): string {
  return fileName.replace(UUID_PREFIX_PATTERN, '');
}

const DELETED_COMMENT_CONTENT = '삭제된 댓글입니다.';

function mapComment(comment: PostComment, currentUserId: number | null): MappedComment {
  const isDeleted = comment.isDeleted ?? comment.content === DELETED_COMMENT_CONTENT;
  return {
    id: comment.id,
    profileImage: comment.author.profileImageUrl,
    name: comment.author.name,
    content: comment.content,
    date: formatShortDateTime(comment.time),
    isAuthor: !isDeleted && currentUserId !== null && comment.author.id === currentUserId,
    isDeleted,
    imageFileUrls: comment.fileUrls
      .filter((f) => isImageFileByType(f.contentType))
      .map(toDisplayFile),
    nonImageFileUrls: comment.fileUrls
      .filter((f) => !isImageFileByType(f.contentType))
      .map(toDisplayFile),
    replies: comment.children.map((child) => mapComment(child, currentUserId)),
  };
}

function toBoardNavItem(board: {
  id: number | null;
  name: string;
  type: 'ALL' | 'NOTICE' | 'GENERAL';
  isPrivate?: boolean;
  boardConfig?: { canWrite: boolean; canComment: boolean };
}): BoardNavItem {
  return {
    id: board.id,
    label: board.name,
    type: board.type,
    isPrivate: board.isPrivate,
    canWrite: board.boardConfig?.canWrite,
  };
}

function buildPostPath(clubId: string, postId: number, boardId: number): string {
  return `/${clubId}/board/${boardId}/${postId}`;
}

function buildBoardPath(clubId: string, boardId: number): string {
  return `/${clubId}/board/${boardId}`;
}

export {
  toCreatePostFile,
  toDisplayFile,
  isImageFileByType,
  stripUuidPrefix,
  mapComment,
  toBoardNavItem,
  buildPostPath,
  buildBoardPath,
};
