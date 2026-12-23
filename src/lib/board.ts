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
 * 저장 키 형식(`{uuid}_원본파일명`)의 UUID 접두사를 제거한다.
 * 원본 파일명에 든 언더바(`Sample(1)A_2주차.pdf`)나 날짜·hex처럼 보이는 접두사(`20240315_회의록.pdf`)는
 * 보존해야 하므로 정식 UUID 형태만 제거한다.
 */
const UUID_PREFIX_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_/i;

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
