const DEFAULT_FILE_NAME = 'download';

/**
 * 헤더 주입·경로 조작에 쓰일 수 있는 문자(제어 문자, 경로 구분자, 따옴표)만 치환한다.
 * 한글·공백·괄호·대괄호·#·& 등 일반 특수문자는 원본 그대로 보존한다.
 */
function sanitizeFileName(fileName: string | null): string {
  const cleaned = (fileName ?? '').replace(/[\u0000-\u001f\u007f/\\"]/g, '_').trim();
  return cleaned || DEFAULT_FILE_NAME;
}

/** RFC 5987 ext-value: encodeURIComponent가 남기는 '()* 도 인코딩한다. */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** 원본 파일명으로 저장되도록 attachment Content-Disposition 값을 만든다. */
function buildAttachmentDisposition(fileName: string | null): string {
  const safeName = sanitizeFileName(fileName);
  // filename*를 지원하지 않는 구형 클라이언트용 ASCII 폴백
  const asciiFallback = safeName.replace(/[^\x20-\x7e]/g, '_');
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeRfc5987(safeName)}`;
}

export { buildAttachmentDisposition };
