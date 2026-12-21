export type ReleaseNoteStatus = 'DRAFT' | 'PUBLISHED';

export interface ReleaseNoteSummary {
  id: number;
  title: string;
  summary: string;
  /** 카드 썸네일 이미지 URL. 없으면 기본 그라데이션 */
  thumbnailUrl: string | null;
  status: ReleaseNoteStatus;
  /** 서비스에 실제 반영된 날짜 (ISO) */
  releasedAt: string | null;
  /** 발행된 시각 (ISO). DRAFT는 null */
  publishedAt: string | null;
}

export interface ReleaseNote extends Omit<ReleaseNoteSummary, 'summary'> {
  /** tiptap이 만든 HTML */
  content: string;
  createdAt: string;
  updatedAt: string;
  authorId: number;
}

/** 썸네일 저장 요청(FileSaveRequest). 서버는 storageKey 만 저장하고 조회 시 thumbnailUrl 로 바꿔 준다 */
export interface ReleaseNoteThumbnailBody {
  fileName: string;
  storageKey: string;
  /** 서버 검증상 양수여야 한다 */
  fileSize: number;
  contentType: string;
}

/** PUT /admin/release-notes/{id} 요청. 전체 교체라 빠진 값은 비워진다 */
export interface UpdateReleaseNoteBody {
  title: string;
  /** tiptap HTML */
  content: string;
  /** 빠지면 썸네일이 지워진다. 수정 시 기존 썸네일도 다시 보내야 유지된다 */
  thumbnail?: ReleaseNoteThumbnailBody;
  /** "YYYY-MM-DDT00:00:00" */
  releasedAt?: string;
}

/** POST /admin/release-notes 요청 */
export interface CreateReleaseNoteBody extends UpdateReleaseNoteBody {
  status: ReleaseNoteStatus;
}

export type PlatformRole = 'DEVELOPER';

export interface ReleaseNoteSlice {
  content: ReleaseNoteSummary[];
  pageNumber: number;
  pageSize: number;
  numberOfElements: number;
  hasNext: boolean;
}

export interface ReleaseNoteHeading {
  text: string;
  level: 1 | 2 | 3;
  /** 본문 안 h1~h3 중 몇 번째인지. 빈 제목을 걸러도 스크롤 위치가 어긋나지 않게 따로 둔다 */
  index: number;
}
