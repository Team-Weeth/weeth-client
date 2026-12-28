/**
 * 업로드 파일이 노출될 수 있는 호스트.
 *
 * - develop: 조회 응답 fileUrl·본문 주소 모두 S3(dev 버킷)
 * - prod: 조회 응답 fileUrl은 CDN, 본문에는 업로드에 쓴 S3(prod 버킷) 주소가 저장됨
 *
 * 같은 파일이 환경·위치에 따라 다른 호스트로 나타나므로, 파일 동일성은 호스트가 아니라
 * storageKey(경로)로 판정한다. 호스트가 추가되면 이 목록만 고친다
 * (next.config.ts의 images.remotePatterns와 /api/download 허용 목록이 이 값을 쓴다).
 */
export const FILE_URL_HOSTS = [
  'weeth-s3-dev.s3.ap-northeast-2.amazonaws.com',
  'weeth-s3-prod.s3.ap-northeast-2.amazonaws.com',
  'cdn.weeth.kr',
] as const;
