# S3·CDN 파일 URL 불일치

## 증상

- prod 게시글 본문·목록 썸네일에 CDN이 아닌 S3 주소가 노출된다 (WTH-89)
- prod에서만 수정 시 이미지 순서가 저장되지 않거나, 첨부가 "본문에 없음"으로 판정된다
- 첨부파일을 받으면 파일명에 UUID가 붙는다 (`00000000-…_Sample(1)A_2주차`) (WTH-88)
- develop에서는 재현되지 않아 QA를 통과한 뒤 prod에서 발견된다

## 원인

- 같은 파일이 위치·환경마다 다른 호스트로 나타난다.
  - 조회 응답 `fileUrl`: develop은 S3 dev 버킷, prod는 CDN
  - 본문 `src`/`data-src`: 에디터가 업로드에 쓴 presigned PUT URL을 저장 → 두 환경 모두 S3
- 그래서 URL 문자열 비교는 develop(둘 다 S3)에서만 맞고 prod(CDN vs S3)에서 깨진다.
- 다운로드 파일명은 cross-origin 링크라 `<a download>`가 무시되고, 브라우저가 URL의 마지막 경로(저장 키)를 쓴다.

## 해결

- 파일 동일성은 호스트와 무관한 `storageKey` 경로로 판정한다 (`src/lib/board/fileUrl.ts`).
- 렌더링 시 본문 주소를 응답 `fileUrl`로 치환한다 (`resolveContentFileUrls`, `toDisplayImages`).
- 다운로드는 `/api/download` 프록시가 `Content-Disposition: filename*=UTF-8''…`로 원본 파일명을 내려준다.
- 호스트 목록은 `src/constants/board/fileHosts.ts` 한 곳에서 관리하고, 다른 곳에 하드코딩하면 테스트가 실패한다.
- 테스트는 `src/test-utils/fileUrlEnvironments.ts`로 develop·prod 두 환경을 모두 돌린다.

규칙: `.claude/rules/file-url.md`

## 참고

- WTH-88 게시판 첨부파일 다운로드 시 파일명에 UUID 노출
- WTH-89 게시글 본문 속 파일 주소가 CDN이 아닌 S3로 표시됨
- 남은 과제: 저장 시점부터 CDN 주소를 넣으려면 presigned URL 응답에 CDN 주소가 필요하다(백엔드).
