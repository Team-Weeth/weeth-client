import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePost as updatePostApi } from '@/lib/actions/board';
import { BOARD_ACTION_ERRORS } from '@/constants/board/error';
import { parseApiError } from '@/lib/error';
import { resolveFilesPayload } from './resolveFilesPayload';
import {
  isFileReferencedInContent,
  isAttachmentNodeInContent,
} from '@/lib/board/getUnreferencedFiles';
import { isSameFileUrl } from '@/lib/board/fileUrl';
import { useClubId } from '@/stores/useClubStore';
import type { UploadFileItem } from '@/stores/usePostStore';
import { usePostStore } from '@/stores/usePostStore';
import { toast } from '@/stores/useToastStore';
import { buildPostPath } from '@/lib/board';
import { validatePost } from './validatePost';

/** HTML 속성値의 엔티티를 디코딩한다 (예: &amp; → &, &quot; → "). */
function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

/**
 * 에디터 HTML 내 <img src="..."> 출현 순서에 맞게 파일 목록을 정렬한다.
 * 이미지 파일은 HTML 등장 순서대로, 이미지가 아닌 파일은 상대 순서를 유지한다.
 * src 속성값은 HTML 엔티티 디코딩 후 비교한다 (&amp; → & 등).
 */
function sortByContentImageOrder(files: UploadFileItem[], content: string): UploadFileItem[] {
  const srcPattern = /<img[^>]+src="([^"]+)"/g;
  const orderedUrls: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = srcPattern.exec(content)) !== null) {
    const decoded = decodeHtmlEntities(match[1]);
    if (!orderedUrls.includes(decoded)) orderedUrls.push(decoded);
  }
  if (orderedUrls.length === 0) return files;

  // 본문 src는 S3, prod 응답 fileUrl은 CDN이라 문자열 비교가 아닌 storageKey로 매칭한다
  const rank = (file: UploadFileItem): number => {
    const idx = orderedUrls.findIndex((u) => isSameFileUrl(u, file));
    return idx === -1 ? Infinity : idx;
  };

  return [...files].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra === Infinity && rb === Infinity) return 0;
    return ra - rb;
  });
}

/**
 * 수정 저장 시 게시글에 남길 파일인지 판정한다.
 *
 * 첨부를 지우는 유일한 방법이 에디터에서 노드를 삭제하는 것이므로, 본문 참조 여부가 곧 유지 여부다.
 * 다만 본문에 인라인된 적 없는 첨부(구버전 게시글)는 지울 수단 자체가 없어,
 * 참조가 없다는 이유로 삭제하면 수정만 해도 첨부가 사라진다. 그래서 이 경우는 그대로 유지한다.
 */
function isKeptInPost(content: string) {
  return (file: UploadFileItem): boolean => {
    if (!file.uploaded) return false;
    if (file.isExisting && !file.wasInlined) return true;
    return isFileReferencedInContent(file, content) || isAttachmentNodeInContent(file, content);
  };
}

export function useUpdatePost() {
  const router = useRouter();
  const { clubId: clubIdParam } = useParams<{ clubId: string }>();
  const clubId = useClubId();
  const queryClient = useQueryClient();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const mutation = useMutation({
    mutationFn: async (postId: number) => {
      const { board, title, content, files, _snapshot } = usePostStore.getState();

      if (!board) {
        toast({ title: '게시판을 선택해주세요.', variant: 'error' });
        throw new Error('board not selected');
      }

      if (!validatePost({ clubId, title, content, files })) {
        throw new Error('validation failed');
      }

      const uploadedFiles = sortByContentImageOrder(files.filter(isKeptInPost(content)), content);
      const filesPayload = resolveFilesPayload(uploadedFiles, _snapshot?.fileIds ?? null);

      return updatePostApi(clubId!, board, postId, { title, content, files: filesPayload });
    },
    onSuccess: (result) => {
      const { _allowNavigation } = usePostStore.getState();
      queryClient.removeQueries({
        queryKey: ['posts', 'detail', clubId, result.boardId, result.id],
      });
      queryClient.invalidateQueries({ queryKey: ['posts', clubId] });
      queryClient.invalidateQueries({ queryKey: ['home', 'recent-posts', clubId] });
      queryClient.invalidateQueries({ queryKey: ['home', 'recent-notices', clubId] });
      queryClient.invalidateQueries({ queryKey: ['home', 'unread-notice', clubId] });
      toast({ title: '게시글이 수정되었습니다.', variant: 'success' });
      _allowNavigation?.();
      setIsRedirecting(true);
      setTimeout(() => {
        router.push(buildPostPath(clubIdParam, result.id, result.boardId));
      }, 0);
      usePostStore.getState().reset();
    },
    onError: (error) => {
      if (error.message === 'board not selected' || error.message === 'validation failed') return;
      const parsed = error instanceof Error ? parseApiError(error) : null;
      const message =
        (parsed?.code && BOARD_ACTION_ERRORS[parsed.code]) || '게시글 수정에 실패했습니다.';
      toast({ title: message, variant: 'error' });
    },
  });

  return {
    updatePost: (postId: number) => mutation.mutate(postId),
    isPending: mutation.isPending || isRedirecting,
  };
}
