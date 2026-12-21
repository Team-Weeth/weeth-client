/**
 * 업로드 파일 URL이 환경마다 어떻게 나타나는지 재현하는 테스트 fixture.
 *
 * - develop: 조회 응답 fileUrl·본문 주소 모두 S3 dev 버킷
 * - prod: 조회 응답 fileUrl은 CDN, 본문에는 업로드에 쓴 S3 prod 버킷 주소
 *
 * 파일 URL을 비교·치환하는 로직은 반드시 `it.each(FILE_URL_ENVIRONMENTS)`로 두 환경을 모두 검증한다.
 * 규칙: .claude/rules/file-url.md
 */
interface FileUrlEnvironment {
  name: 'develop' | 'prod';
  /** 조회 응답 FileItem.fileUrl의 origin */
  responseOrigin: string;
  /** 에디터가 본문(src/data-src)에 저장하는 업로드 주소의 origin */
  contentOrigin: string;
}

const FILE_URL_ENVIRONMENTS: FileUrlEnvironment[] = [
  {
    name: 'develop',
    responseOrigin: 'https://weeth-s3-dev.s3.ap-northeast-2.amazonaws.com',
    contentOrigin: 'https://weeth-s3-dev.s3.ap-northeast-2.amazonaws.com',
  },
  {
    name: 'prod',
    responseOrigin: 'https://cdn.weeth.kr',
    contentOrigin: 'https://weeth-s3-prod.s3.ap-northeast-2.amazonaws.com',
  },
];

/** S3 SDK·브라우저처럼 경로를 퍼센트 인코딩한 URL을 만든다. */
function toFileUrl(origin: string, storageKey: string): string {
  return `${origin}/${storageKey.split('/').map(encodeURIComponent).join('/')}`;
}

/** 한 환경에서 storageKey 파일의 응답 fileUrl과 본문 주소를 만든다. */
function fileUrlsIn(env: FileUrlEnvironment, storageKey: string) {
  return {
    responseUrl: toFileUrl(env.responseOrigin, storageKey),
    contentUrl: toFileUrl(env.contentOrigin, storageKey),
  };
}

export { FILE_URL_ENVIRONMENTS, fileUrlsIn, toFileUrl, type FileUrlEnvironment };
