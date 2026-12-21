import { isImageFileByType } from '@/lib/board';
import {
  isAttachmentNodeInContent,
  isFileReferencedInContent,
} from '@/lib/board/getUnreferencedFiles';
import { resolveContentFileUrls } from '@/lib/board/resolveContentFileUrls';
import type { FileItem } from '@/types/file';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;');
}

/** 본문에 이미지(`<img>`)나 첨부 노드(`data-file-attachment`)로 들어 있는 파일인지 */
function isInlinedInContent(file: Pick<FileItem, 'fileUrl' | 'storageKey'>, content: string) {
  return isFileReferencedInContent(file, content) || isAttachmentNodeInContent(file, content);
}

/** 파일을 에디터가 파싱하는 노드 HTML로 만든다 (InlineImage: figure>img, FileAttachment: div) */
function toEditorNodeHtml(file: FileItem): string {
  if (isImageFileByType(file.contentType)) {
    return `<figure><img src="${escapeHtml(file.fileUrl)}" alt="${escapeHtml(file.fileName)}" /></figure>`;
  }
  return (
    `<div data-file-attachment="" data-src="${escapeHtml(file.fileUrl)}"` +
    ` data-file-name="${escapeHtml(file.fileName)}" data-file-size="${file.fileSize}"` +
    ` data-content-type="${escapeHtml(file.contentType)}"></div>`
  );
}

/**
 * 게시글 수정 에디터의 초기 본문을 만든다.
 *
 * - 인라인 업로드(2026-10-12) 이전 게시글은 첨부가 본문에 없고 `fileUrls`에만 있다.
 *   상세 화면은 이를 본문 뒤에 붙여 보여주지만 에디터는 본문만 불러와 첨부가 보이지 않았다.
 *   본문에 없는 첨부를 에디터 노드로 끝에 붙여, 보이고 지울 수 있게 한다.
 * - 본문의 업로드 주소(S3)는 응답 fileUrl(prod는 CDN)로 맞춘다 (WTH-89).
 */
function buildEditInitialContent(content: string, files: FileItem[]): string {
  const resolved = resolveContentFileUrls(content, files);
  const legacyHtml = files
    .filter((file) => !isInlinedInContent(file, content))
    .map(toEditorNodeHtml)
    .join('');
  return legacyHtml ? `${resolved}${legacyHtml}` : resolved;
}

export { buildEditInitialContent, isInlinedInContent };
