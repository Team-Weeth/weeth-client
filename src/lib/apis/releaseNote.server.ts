import { cache } from 'react';

import { API_BASE_PATH } from '@/constants/api';
import { ApiError, apiServer } from '@/lib/apis/server';
import type { ApiResponse } from '@/types/common';
import type {
  CreateReleaseNoteBody,
  PlatformRole,
  ReleaseNote,
  ReleaseNoteSlice,
  ReleaseNoteStatus,
  UpdateReleaseNoteBody,
} from '@/types/releaseNote';

export const RELEASE_NOTES_TAG = 'release-notes';

type QueryParams = Record<string, string | number | undefined>;

function toQueryString(params: QueryParams = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') searchParams.set(key, String(value));
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

/**
 * 공개 API 는 비로그인 사용자도 보는 페이지에서 부르므로 토큰 없이 요청한다.
 * apiServer 는 refresh 토큰만 남은 경우 갱신 리다이렉트를 타서 공개 페이지에서 쓰면 안 된다.
 */
async function publicGet<T>(path: string, params?: QueryParams): Promise<T> {
  const response = await fetch(`${API_BASE_PATH}${path}${toQueryString(params)}`, {
    next: { revalidate: 300, tags: [RELEASE_NOTES_TAG] },
  });

  if (!response.ok) {
    let code = 0;
    let message: string | undefined;
    try {
      const body: { code?: unknown; message?: unknown } = await response.json();
      if (typeof body.code === 'number') code = body.code;
      if (typeof body.message === 'string') message = body.message;
    } catch {
      // not JSON
    }
    throw new ApiError(response.status, code, message ?? `API Error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

/** 404(없거나 DRAFT)는 null 로 바꿔 페이지에서 notFound() 로 처리한다 */
function nullIfNotFound(error: unknown): null {
  if (error instanceof ApiError && error.status === 404) return null;
  throw error;
}

interface ListParams {
  page?: number;
  size?: number;
}

export const releaseNoteServerApi = {
  /** 공개 목록 (PUBLISHED 만) */
  getList: ({ keyword, page, size }: ListParams & { keyword?: string } = {}) =>
    publicGet<ApiResponse<ReleaseNoteSlice>>('/release-notes', { keyword, page, size }),

  /** 공개 상세. DRAFT 거나 없으면 null */
  getById: cache((id: number) =>
    publicGet<ApiResponse<ReleaseNote>>(`/release-notes/${id}`)
      .then((res) => res.data)
      .catch(nullIfNotFound),
  ),

  /** 백오피스 목록 (DRAFT 포함) */
  getAdminList: ({
    status,
    page = 0,
    size = 12,
  }: ListParams & { status?: ReleaseNoteStatus } = {}) =>
    apiServer.get<ApiResponse<ReleaseNoteSlice>>('/admin/release-notes', {
      params: { page, size, ...(status && { status }) },
      cache: 'no-store',
    }),

  /** 백오피스 상세 (DRAFT 포함). 없으면 null */
  getAdminById: (id: number) =>
    apiServer
      .get<ApiResponse<ReleaseNote>>(`/admin/release-notes/${id}`, { cache: 'no-store' })
      .then((res) => res.data)
      .catch(nullIfNotFound),

  /** 로그인 사용자의 플랫폼 권한. 일반 사용자는 null */
  getMyPlatformRole: cache(() =>
    apiServer
      .get<
        ApiResponse<{ platformRole?: PlatformRole | null }>
      >('/users/me/profiles', { cache: 'no-store' })
      .then((res) => res.data.platformRole ?? null),
  ),

  /** 작성 (Server Action) */
  create: (body: CreateReleaseNoteBody) =>
    apiServer.post<ApiResponse<{ id: number }>>('/admin/release-notes', body),

  /** 수정 — 전체 교체, 발행 상태는 유지 (Server Action) */
  update: (id: number, body: UpdateReleaseNoteBody) =>
    apiServer.put<ApiResponse<string>>(`/admin/release-notes/${id}`, body),

  /** 발행 상태 변경 (Server Action) */
  updateStatus: (id: number, status: ReleaseNoteStatus) =>
    apiServer.patch<ApiResponse<string>>(`/admin/release-notes/${id}/status`, { status }),

  /** 삭제 (Server Action) */
  delete: (id: number) => apiServer.delete<ApiResponse<string>>(`/admin/release-notes/${id}`),
};
