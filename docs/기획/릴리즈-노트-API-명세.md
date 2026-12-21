# 릴리즈 노트 API 명세

- **status**: proposed
- **date**: 2026-11-02
- **관련**: [[도메인-용어집]], [[ADR-002-data-fetching-strategy]]

서비스 전체 사용자에게 보여주는 업데이트 소식(릴리즈 노트)을 서비스 안에서 작성하고 조회하기 위한 API 명세.

- **조회(공개 페이지)**: 로그인과 무관한 독립 페이지. 인증이 필요 없고, 로그인 버튼 등 인증 UI도 두지 않는다 (예: 채널톡 업데이트 사이트 형태).
- **작성(백오피스)**: 공개 페이지와 분리된 백오피스에서 개발자(`DEVELOPER`)가 작성/수정/발행한다.

## 배경 / 원칙

- 릴리즈 노트는 **동아리와 무관한 플랫폼 전역 콘텐츠**다. 경로에 `clubId`를 두지 않는다.
- 기존 `Role`(`LEAD`/`ADMIN`/`USER`)은 동아리 단위 권한이라 쓰지 않는다. 동아리 운영진이 전체 공지를 발행할 수 있게 되기 때문이다.
- 작성 권한은 **플랫폼 권한(`platformRole`)** 으로 판단한다. 개발자 계정에만 부여한다.
- 권한 검증은 반드시 **서버**에서 한다. 프론트의 버튼 숨김은 UX 용도이며 보안 수단이 아니다.
- 응답 형식은 기존 규약을 따른다. 단건/명령은 `CommonResponse { code, message, data }`, 목록은 `SliceResponse { content, pageNumber, pageSize, numberOfElements, hasNext }`.

## 1. 권한 모델

### 1-1. PlatformRole

| 값 | 설명 | 부여 방식 |
| --- | --- | --- |
| `DEVELOPER` | 릴리즈 노트 작성/수정/삭제/발행 가능 | DB 직접 지정 또는 서버 설정 (화면 부여 기능은 1차 범위 아님) |
| `null` | 일반 사용자 | 기본값 |

### 1-2. 기존 API 변경: 내 정보에 `platformRole` 추가

프론트가 "작성" 버튼 노출 여부를 판단하려면 로그인한 유저 정보에 값이 필요하다.

- 대상: `GET /api/v4/users/me/profiles` 응답의 유저 단위 필드 (또는 유저 정보를 내려주는 기존 API 중 적절한 곳)
- 추가 필드: `platformRole: 'DEVELOPER' | null`

> 프론트는 이 값을 `useUserStore`에 저장해 UI 제어에만 사용한다.

### 1-3. 접근 권한 요약

| 동작 | 일반 사용자 | DEVELOPER |
| --- | --- | --- |
| `PUBLISHED` 노트 목록/상세 조회 (공개 API) | O (**비로그인 포함**) | O |
| `DRAFT` 노트 조회 (백오피스 API) | X (403) | O |
| 작성 / 수정 / 삭제 / 상태 변경 | X (403) | O |

## 2. 데이터 모델

### ReleaseNote

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `id` | int64 | O | PK |
| `title` | string | O | 제목. 최대 100자. 카드/목록에서는 "2026.11.02 업데이트"(`releasedAt` 기준) 아래 부제로 쓰이므로 `[weeth update]` 같은 접두어는 붙이지 않는다 |
| `thumbnailUrl` | string | - | 카드 썸네일 이미지 URL. 없으면 프론트가 기본 그라데이션을 보여준다 |
| `content` | string | O | 본문 (tiptap이 만든 HTML) |
| `status` | `'DRAFT' \| 'PUBLISHED'` | O | 발행 상태 |
| `releasedAt` | date-time | - | 서비스에 실제 반영된 날짜. 노트에 표시되는 "업데이트 일자" |
| `publishedAt` | date-time | - | 발행(`PUBLISHED`로 전환)된 시각. `DRAFT`는 null |
| `createdAt` | date-time | O | 생성 시각 |
| `updatedAt` | date-time | O | 수정 시각 |
| `authorId` | int64 | O | 작성자 유저 ID |

> `releasedAt`과 `publishedAt`을 나누는 이유: 기능이 반영된 날과 노트를 올린 날이 다를 수 있다 (flex 업데이트 노트도 동일).

## 3. 엔드포인트

공통 prefix는 `/api/v4`이다.

### 3-1. 공개 조회 (**인증 불필요 — 비로그인 사용자 포함**)

토큰 유무와 관계없이 항상 `PUBLISHED` 노트만 내려준다. `DRAFT`는 어떤 경우에도 포함하지 않는다.

#### `GET /api/v4/release-notes` 목록

| 파라미터 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `keyword` | string | - | 제목/본문 검색어. 없으면 전체 |
| `page` | int | 0 | 페이지 번호 |
| `size` | int | 12 | 페이지 크기 (목록은 3열 그리드라 12) |

- 정렬: `releasedAt` 내림차순 (없으면 `publishedAt`)
- `SliceResponse`라 전체 개수가 없으므로 프론트는 번호형 대신 이전/다음 페이지 이동만 제공한다.
- 상세 하단의 "다른 업데이트"도 이 API(`size=4`)로 가져와 현재 글을 제외한다.

응답 `data`: `SliceResponse<ReleaseNoteSummary>`

```json
{
  "code": 200,
  "message": "릴리즈 노트 목록 조회 성공",
  "data": {
    "content": [
      {
        "id": 12,
        "title": "게시판 이미지 표시 개선",
        "summary": "본문에 넣은 이미지가 첨부 목록에 중복으로 보이지 않아요.",
        "thumbnailUrl": null,
        "status": "PUBLISHED",
        "releasedAt": "2026-11-02T00:00:00",
        "publishedAt": "2026-11-01T18:00:00"
      }
    ],
    "pageNumber": 0,
    "pageSize": 10,
    "numberOfElements": 1,
    "hasNext": false
  }
}
```

`ReleaseNoteSummary`는 `content`(본문)를 제외하고, 서버가 본문에서 텍스트를 뽑아 만든 `summary`(최대 100자)를 포함한다.

#### `GET /api/v4/release-notes/{releaseNoteId}` 상세

- `DRAFT`이거나 없는 노트는 **404**

응답 `data`: `ReleaseNote` 전체 필드

### 3-2. 백오피스 (DEVELOPER 전용)

로그인이 필요하고, 권한이 없으면 **403**을 반환한다.

#### `GET /api/v4/admin/release-notes` 목록 (DRAFT 포함)

공개 목록과 같은 응답 형태이며 `DRAFT`를 포함한다. 정렬은 `createdAt` 내림차순.

#### `GET /api/v4/admin/release-notes/{releaseNoteId}` 상세 (DRAFT 포함)

수정 화면 진입용. `ReleaseNote` 전체 필드.

#### `POST /api/v4/admin/release-notes` 작성

요청 본문:

```json
{
  "title": "[weeth update] 게시판 이미지 표시 개선",
  "content": "<h3>개선된 기능 : ...</h3><p>...</p>",
  "releasedAt": "2026-11-02T00:00:00",
  "status": "DRAFT"
}
```

| 필드 | 필수 | 검증 |
| --- | --- | --- |
| `title` | O | 공백 불가, 최대 100자 |
| `content` | O | 공백 불가. HTML은 서버에서 sanitize |
| `releasedAt` | - | |
| `thumbnail` | - | presigned 업로드 결과 `FileSaveRequest { fileName, storageKey, fileSize(양수), contentType }`. 서버는 `storageKey`만 저장하고 조회 응답에서 `thumbnailUrl`로 변환한다 |
| `status` | - | 기본값 `DRAFT`. `PUBLISHED`로 보내면 즉시 발행 |

응답 `data`: `{ "id": 12 }`

#### `PUT /api/v4/admin/release-notes/{releaseNoteId}` 수정

요청 본문은 작성과 동일하다 (`status` 제외). 발행된 노트도 수정할 수 있다.
전체 교체라 `thumbnail`을 빼면 썸네일이 지워진다. 기존 썸네일을 유지하려면 다시 보내야 하며, 응답에 storageKey가 없어 프론트는 `thumbnailUrl` 경로에서 복원한다.

응답 `data`: 없음 (`CommonResponse<Void>`)

#### `PATCH /api/v4/admin/release-notes/{releaseNoteId}/status` 발행 상태 변경

```json
{ "status": "PUBLISHED" }
```

- `DRAFT` → `PUBLISHED`: `publishedAt`을 현재 시각으로 기록
- `PUBLISHED` → `DRAFT`: 비공개 전환. `publishedAt`은 null로 초기화

#### `DELETE /api/v4/admin/release-notes/{releaseNoteId}` 삭제

응답 `data`: 없음

### 3-3. 에러 응답

| 상황 | HTTP | 비고 |
| --- | --- | --- |
| 미로그인 (백오피스 API) | 401 | 공개 조회 API는 미로그인도 허용 |
| 권한 없음 (백오피스 API) | 403 | |
| 없는 노트, 또는 공개 API로 `DRAFT` 조회 | 404 | |
| 검증 실패 (`title` 공백 등) | 400 | |

## 4. 이미지 업로드

본문에 스크린샷이 들어가므로 에디터에서 이미지를 올릴 수 있어야 한다. 게시판 에디터가 쓰는 기존 파일 업로드 방식을 그대로 재사용하는 것을 우선 검토한다.

- 확인 필요: 기존 업로드 API가 클럽 단위(`clubId` 필요)라면 릴리즈 노트용으로 클럽 무관한 업로드 경로가 필요하다.
- 썸네일과 본문 이미지는 기존 presigned URL 발급(`GET /files?ownerType=...`)을 재사용한다. `OwnerType`에 **`RELEASE_NOTE`** 를 추가해야 한다 (프론트 `lib/apis/file.ts`의 `OwnerType`도 함께 갱신).
- 백오피스 목록 API(`GET /api/v4/admin/release-notes`)는 `status`(`DRAFT` | `PUBLISHED`) 필터 파라미터를 받는다.

## 5. 1차 범위 밖 (추후)

- 안 읽음 뱃지: "마지막으로 읽은 노트" 저장이 필요하다 (`GET /release-notes/unread-count`, `POST /release-notes/read`).
- 화면에서 `DEVELOPER` 권한 부여/회수.
- 대상 버전이나 클럽별 노출 제어.
- 노트 수정 이력.

## 6. 프론트 연동 메모

- **공개 페이지** `(public)/release-notes`: `/release-notes`(목록, `?q=` 검색), `/release-notes/[id]`(상세). 동아리 헤더나 로그인 UI 없이 전용 헤더("Weeth 업데이트")만 쓴다. RSC에서 공개 API를 토큰 없이 호출한다.
- **백오피스** `(private)/backoffice`: `/backoffice/release-notes`(목록), `/new`, `/[id]/edit`. `proxy.ts`의 `PRIVATE_PATHS`로 로그인을 요구하고, 레이아웃에서 서버 측으로 `platformRole`을 확인한다. 공개 페이지에는 작성/수정 버튼을 두지 않는다.
- 작성/수정/삭제/상태 변경은 Server Action (`lib/actions/releaseNote.ts`)에서 호출하고 `revalidatePath`/`revalidateTag`로 목록을 갱신한다.
- 타입: 백엔드 반영 후 `pnpm generate:types`로 `api.d.ts`를 갱신하고 사용한다 ([[ADR-004-openapi-typescript]]).
