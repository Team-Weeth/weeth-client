import { urlMatchesStorageKey, type UrlComparableFile } from '@/lib/board/fileUrl';

const URL_ATTRIBUTE_PATTERN = /(\s(?:src|data-src)=")([^"]*)(")/gi;

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * 본문의 `<img src>` / `data-src`에 박힌 업로드 주소를 조회 응답의 fileUrl로 바꾼다.
 *
 * 에디터는 업로드 직후 presigned PUT URL(S3)을 본문에 저장한다. prod 조회 응답의 fileUrl은
 * CDN이므로 storageKey로 같은 파일을 찾아 응답 주소로 맞춘다. develop은 둘 다 S3라 결과가 같다.
 * storageKey가 일치하지 않는 외부 주소는 그대로 둔다.
 */
function resolveContentFileUrls(htmlContent: string, files: UrlComparableFile[]): string {
  const keyed = files.filter((f) => f.storageKey);
  if (keyed.length === 0) return htmlContent;

  return htmlContent.replace(
    URL_ATTRIBUTE_PATTERN,
    (match, prefix: string, value: string, suffix: string) => {
      const file = keyed.find((f) => urlMatchesStorageKey(value, f.storageKey));
      return file ? `${prefix}${escapeAttribute(file.fileUrl)}${suffix}` : match;
    },
  );
}

export { resolveContentFileUrls };
