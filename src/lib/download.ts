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

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

/** Capacitor 네이티브 셸(앱) 안에서 실행 중인지. 웹·SSR에서는 false */
function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const capacitor = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
  return capacitor?.isNativePlatform?.() === true;
}

/**
 * 앱 웹뷰(Android)에는 다운로드 처리기가 없어 `/api/download` 응답을 받지 못한다.
 * 앱에서는 원본 파일 주소(다른 도메인)로 이동시켜 Capacitor가 외부 브라우저로 열게 한다.
 * 웹에서는 아무것도 하지 않아 기본 링크(프록시 다운로드)가 동작한다.
 *
 * @returns 앱이라 기본 동작을 막고 원본 주소로 이동했으면 true
 */
function openOriginalInNativeApp(
  event: { preventDefault: () => void },
  fileUrl: string,
  navigate: (url: string) => void = (url) => window.location.assign(url),
): boolean {
  if (!isNativeApp()) return false;
  event.preventDefault();
  navigate(fileUrl);
  return true;
}

export { buildDownloadUrl, isNativeApp, openOriginalInNativeApp };
