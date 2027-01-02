import { stripUuidPrefix } from '@/lib/board';
import { fileNameFromUrl } from '@/lib/board/fileUrl';
import { stripHtml } from '@/lib/stripHtml';
import type { DisplayFile } from '@/types/file';
import type { ReleaseNoteHeading, ReleaseNoteThumbnailBody } from '@/types/releaseNote';

function decodeHtmlAttribute(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * 본문의 파일 첨부 노드(div[data-file-attachment])를 다운로드 목록용으로 뽑는다.
 * 노드는 data 속성만 가진 빈 div 로 저장되어 본문 HTML 만으로는 화면에 보이지 않는다.
 */
function extractReleaseNoteAttachments(html: string): DisplayFile[] {
  const files: DisplayFile[] = [];
  const seen = new Set<string>();

  for (const [tag] of html.matchAll(/<div\b[^>]*\bdata-file-attachment\b[^>]*>/gi)) {
    const attr = (name: string) => {
      const match = new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag);
      return match ? decodeHtmlAttribute(match[1]) : '';
    };
    const fileUrl = attr('data-src');
    if (!fileUrl || seen.has(fileUrl)) continue;
    seen.add(fileUrl);

    const fileSize = Number(attr('data-file-size'));
    files.push({
      id: fileUrl,
      fileUrl,
      // data-file-name은 원본명 그대로. 없으면 주소(저장 키)에서 디코딩한 이름의 UUID 접두사를 뗀다
      fileName: attr('data-file-name') || stripUuidPrefix(fileNameFromUrl(fileUrl)) || '첨부파일',
      fileSize: Number.isFinite(fileSize) ? fileSize : undefined,
      contentType: attr('data-content-type') || undefined,
    });
  }

  return files;
}

/**
 * 조회 응답의 thumbnailUrl 로 수정 요청용 썸네일 값을 복원한다.
 * 서버는 storageKey 만 저장하고 `{S3 또는 CDN 주소}/{storageKey}` 로 내려주므로 경로가 곧 storageKey 다.
 * 응답에 파일 메타데이터가 없어 나머지 값은 서버 검증만 통과하도록 채운다 (서버는 storageKey 만 쓴다).
 */
function toExistingThumbnailBody(thumbnailUrl: string): ReleaseNoteThumbnailBody | undefined {
  let pathname: string;
  try {
    pathname = new URL(thumbnailUrl).pathname;
  } catch {
    return undefined;
  }

  let storageKey = pathname.replace(/^\/+/, '');
  try {
    storageKey = decodeURIComponent(storageKey);
  } catch {
    // 잘못된 퍼센트 인코딩은 그대로 둔다
  }
  if (!storageKey) return undefined;

  const fileName = storageKey.split('/').pop() || storageKey;
  const extension = fileName.split('.').pop()?.toLowerCase();
  const contentType =
    extension === 'jpg' || extension === 'jpeg'
      ? 'image/jpeg'
      : extension === 'webp' || extension === 'gif'
        ? `image/${extension}`
        : 'image/png';

  return { fileName, storageKey, fileSize: 1, contentType };
}

/** ISO 문자열 → "2026. 11. 2" */
function formatReleaseNoteDate(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}`;
}

/** ISO 문자열 → "YYYY-MM-DD" (CalendarPicker 값 형식) */
function toDateInputValue(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** ISO 문자열 → "2026.11.02 업데이트" (카드/목록 제목) */
function formatReleaseNoteHeading(iso: string | null) {
  if (!iso) return '업데이트';
  const date = new Date(iso);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}.${month}.${day} 업데이트`;
}

/** ISO 문자열 → "2026년 12월 31일 업데이트 소식" (기본 썸네일 문구) */
function formatReleaseNoteThumbnailDate(iso: string | null) {
  if (!iso) return '업데이트 소식';
  const date = new Date(iso);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 업데이트 소식`;
}

/** 본문 HTML에서 목차용 h1~h3 를 문서 순서대로 뽑는다 (에디터가 지원하는 제목 단계) */
function extractReleaseNoteHeadings(html: string): ReleaseNoteHeading[] {
  return [...html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map(([, level, inner], index) => ({
      text: stripHtml(inner),
      level: Number(level) as ReleaseNoteHeading['level'],
      index,
    }))
    .filter((heading) => heading.text.length > 0);
}

export {
  extractReleaseNoteAttachments,
  extractReleaseNoteHeadings,
  formatReleaseNoteDate,
  formatReleaseNoteHeading,
  formatReleaseNoteThumbnailDate,
  toDateInputValue,
  toExistingThumbnailBody,
};
