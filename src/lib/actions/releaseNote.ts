'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { RELEASE_NOTES_TAG, releaseNoteServerApi } from '@/lib/apis/releaseNote.server';
import { ApiError } from '@/lib/apis/server';
import type {
  CreateReleaseNoteBody,
  ReleaseNoteStatus,
  UpdateReleaseNoteBody,
} from '@/types/releaseNote';

/** ApiError의 code를 클라이언트에서 파싱할 수 있도록 "[status:code] message" 형식으로 re-throw */
function rethrowWithCode(error: unknown): never {
  if (error instanceof ApiError) {
    throw new Error(`[${error.status}:${error.code}] ${error.message}`);
  }
  throw error;
}

/** 공개 페이지는 태그로 캐싱하므로 태그와 경로를 같이 무효화한다 */
function revalidateReleaseNotes() {
  updateTag(RELEASE_NOTES_TAG);
  revalidatePath('/release-notes', 'layout');
  revalidatePath('/backoffice/release-notes', 'layout');
}

export async function createReleaseNote(body: CreateReleaseNoteBody) {
  try {
    const response = await releaseNoteServerApi.create(body);
    revalidateReleaseNotes();
    return response.data;
  } catch (error) {
    rethrowWithCode(error);
  }
}

/** PUT 은 발행 상태를 유지하므로, 상태가 바뀌면 PATCH 를 이어서 보낸다 */
export async function updateReleaseNote(
  id: number,
  body: UpdateReleaseNoteBody,
  nextStatus?: ReleaseNoteStatus,
) {
  try {
    await releaseNoteServerApi.update(id, body);
    if (nextStatus) await releaseNoteServerApi.updateStatus(id, nextStatus);
    revalidateReleaseNotes();
  } catch (error) {
    rethrowWithCode(error);
  }
}

export async function deleteReleaseNote(id: number) {
  try {
    await releaseNoteServerApi.delete(id);
    revalidateReleaseNotes();
  } catch (error) {
    rethrowWithCode(error);
  }
}
