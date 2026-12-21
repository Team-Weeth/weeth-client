/**
 * 첨부파일 다운로드 경로를 만든다.
 *
 * S3/CDN은 다른 출처(cross-origin)라 `<a download="원본명">`이 무시되고,
 * 브라우저가 저장 키(`{uuid}_원본명`)를 그대로 파일명으로 쓴다.
 * 같은 출처의 `/api/download`를 거쳐 Content-Disposition으로 원본 파일명을 지정한다.
 */
function buildDownloadUrl(fileUrl: string, fileName: string): string {
  const params = new URLSearchParams({ url: fileUrl, fileName });
  return `/api/download?${params.toString()}`;
}

export { buildDownloadUrl };
