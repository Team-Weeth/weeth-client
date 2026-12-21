/**
 * 파일 URL 비교 유틸.
 *
 * 같은 파일이 develop(S3)·prod(CDN)·본문(업로드에 쓴 S3 주소)에서 서로 다른 호스트로 나타난다.
 * URL 문자열(`===`)로 비교하면 한 환경에서만 동작하므로, 파일 동일성은 항상 이 모듈로 판정한다.
 * 규칙: .claude/rules/file-url.md
 */

function decodeSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // 잘못된 퍼센트 인코딩은 디코딩 없이 비교한다
    return value;
  }
}

function stripQuery(url: string): string {
  return url.split('?')[0];
}

/** URL에서 쿼리·호스트를 떼고 디코딩된 경로만 반환한다. HTML 엔티티 `&amp;`도 풀어준다. */
function toDecodedPath(url: string): string {
  const withoutQuery = stripQuery(url.replace(/&amp;/g, '&'));
  try {
    return decodeSafely(new URL(withoutQuery).pathname);
  } catch {
    // 상대 경로 등 절대 URL로 파싱되지 않는 값은 그대로 둔다
    return decodeSafely(withoutQuery);
  }
}

/**
 * storageKey는 서버가 저장한 원문(인코딩되지 않은 값)이므로 디코딩하지 않는다.
 * 디코딩하면 파일명에 원래 든 `%20` 같은 문자열이 공백으로 바뀌어 자기 URL과도 일치하지 않는다.
 * URL 쪽만 디코딩해(`toDecodedPath`) 원문 키와 비교한다.
 */
function normalizeStorageKey(storageKey: string): string {
  return storageKey.replace(/^\/+/, '');
}

/** url이 storageKey 파일을 가리키는지 호스트(S3 dev/prod, CDN)와 무관하게 판정한다. */
function urlMatchesStorageKey(url: string, storageKey: string | undefined): boolean {
  if (!storageKey) return false;
  const key = normalizeStorageKey(storageKey);
  return key !== '' && toDecodedPath(url).endsWith(`/${key}`);
}

interface UrlComparableFile {
  fileUrl: string;
  storageKey?: string;
}

/**
 * 두 위치의 URL이 같은 파일인지 판정한다.
 * storageKey가 있으면 경로로, 없으면 쿼리·인코딩 차이를 무시한 URL 비교로 폴백한다.
 */
function isSameFileUrl(url: string, file: UrlComparableFile): boolean {
  if (file.storageKey) return urlMatchesStorageKey(url, file.storageKey);
  return toDecodedPath(url) === toDecodedPath(file.fileUrl);
}

/** URL 경로의 마지막 세그먼트(저장 키의 파일명 부분)를 디코딩해 반환한다. 표시명이 없을 때의 대체값. */
function fileNameFromUrl(url: string): string {
  const segments = toDecodedPath(url).split('/');
  return segments[segments.length - 1] ?? '';
}

/** url이 가리키는 파일을 목록에서 찾는다. */
function findFileByUrl<T extends UrlComparableFile>(url: string, files: T[]): T | undefined {
  return files.find((file) => isSameFileUrl(url, file));
}

export {
  decodeSafely,
  stripQuery,
  toDecodedPath,
  normalizeStorageKey,
  urlMatchesStorageKey,
  isSameFileUrl,
  findFileByUrl,
  fileNameFromUrl,
  type UrlComparableFile,
};
