'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { PostEditorShell } from '@/components/board/PostEditorShell';
import { ReleaseNoteStatusBadge } from '@/components/release-note/ReleaseNoteStatusBadge';
import { ReleaseNoteThumbnailField } from '@/components/release-note/ReleaseNoteThumbnailField';
import { Button } from '@/components/ui/Button';
import { CalendarPicker } from '@/components/ui/CalendarPicker';
import { createReleaseNote, updateReleaseNote } from '@/lib/actions/releaseNote';
import { uploadFile } from '@/lib/apis/upload';
import {
  formatReleaseNoteHeading,
  toDateInputValue,
  toExistingThumbnailBody,
} from '@/lib/releaseNote';
import { usePostStore } from '@/stores/usePostStore';
import { toastError, toastSuccess } from '@/stores/useToastStore';
import type { ReleaseNote, ReleaseNoteStatus } from '@/types/releaseNote';

interface ReleaseNoteFormProps {
  note?: ReleaseNote;
}

interface ThumbnailState {
  url: string;
  file?: File;
}

function ReleaseNoteForm({ note }: ReleaseNoteFormProps) {
  const router = useRouter();
  const isEdit = !!note;
  const title = usePostStore((s) => s.title);
  const [releasedAt, setReleasedAt] = useState(toDateInputValue(note?.releasedAt ?? null));
  const [thumbnail, setThumbnail] = useState<ThumbnailState | null>(
    note?.thumbnailUrl ? { url: note.thumbnailUrl } : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 로컬 미리보기 blob URL 은 교체·삭제·언마운트 시 해제한다
  const blobUrlRef = useRef<string | null>(null);
  const replaceBlobUrl = (next: string | null) => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = next;
  };
  useEffect(() => () => replaceBlobUrl(null), []);

  useLayoutEffect(() => {
    const { reset, setTitle, setContent } = usePostStore.getState();
    reset();
    if (note) {
      setTitle(note.title);
      setContent(note.content);
    }
    return () => usePostStore.getState().reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 노트가 바뀔 때만 초기화
  }, [note?.id]);

  const handleSelectThumbnail = (file: File) => {
    const url = URL.createObjectURL(file);
    replaceBlobUrl(url);
    setThumbnail({ url, file });
  };

  const handleRemoveThumbnail = () => {
    replaceBlobUrl(null);
    setThumbnail(null);
  };

  const handleSubmit = async (status: ReleaseNoteStatus) => {
    const { content, files, _allowNavigation } = usePostStore.getState();
    const hasText = !!content.replace(/<[^>]*>/g, '').trim();

    if (!title.trim() || !hasText) {
      toastError('제목과 내용을 입력해주세요.');
      return;
    }
    // 업로드가 끝나기 전 본문의 이미지/파일 주소는 blob: 이라 그대로 저장되면 깨진다
    if (files.some((f) => !f.uploaded && f.file)) {
      toastError('파일 업로드가 진행 중이에요. 잠시 후 다시 저장해주세요.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 서버는 storageKey 로 썸네일을 저장한다. PUT 은 전체 교체라 기존 썸네일도 다시 보낸다
      const thumbnailBody = thumbnail?.file
        ? await uploadFile(thumbnail.file, 'RELEASE_NOTE')
        : thumbnail
          ? toExistingThumbnailBody(thumbnail.url)
          : undefined;
      const body = {
        title: title.trim(),
        content,
        thumbnail: thumbnailBody,
        releasedAt: releasedAt ? `${releasedAt}T00:00:00` : undefined,
      };

      const statusChanged = note?.status !== status;
      if (note) {
        await updateReleaseNote(note.id, body, statusChanged ? status : undefined);
      } else {
        await createReleaseNote({ ...body, status });
      }

      if (!statusChanged) toastSuccess('저장했어요.');
      else toastSuccess(status === 'PUBLISHED' ? '발행했어요.' : '임시저장했어요.');
      _allowNavigation?.();
      router.push('/backoffice/release-notes');
    } catch (error) {
      console.error('[release-note] submit failed', error);
      toastError('저장하지 못했어요. 잠시 후 다시 시도해주세요.');
      setIsSubmitting(false);
    }
  };

  return (
    <PostEditorShell
      align="center"
      initialContent={note?.content}
      ownerType="RELEASE_NOTE"
      header={
        <div className="flex w-full flex-col gap-500">
          <div className="flex flex-wrap items-center justify-between gap-300">
            <div className="flex items-center gap-300">
              <Link
                href="/backoffice/release-notes"
                className="typo-body2 text-text-alternative hover:text-text-normal transition-colors"
              >
                ← 목록
              </Link>
              <h1 className="typo-sub2 text-text-strong">
                {isEdit ? '릴리즈 노트 수정' : '새 릴리즈 노트'}
              </h1>
              {note && <ReleaseNoteStatusBadge status={note.status} />}
            </div>
            <div className="flex items-center gap-200">
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSubmit('DRAFT')}
              >
                {/* 발행된 노트를 DRAFT 로 저장하면 공개 페이지에서 내려간다 */}
                {note?.status === 'PUBLISHED' ? '비공개로 저장' : '임시저장'}
              </Button>
              <Button size="sm" disabled={isSubmitting} onClick={() => handleSubmit('PUBLISHED')}>
                {isEdit && note.status === 'PUBLISHED' ? '수정 완료' : '발행하기'}
              </Button>
            </div>
          </div>

          <section
            aria-label="노트 설정"
            className="bg-container-neutral tablet:grid-cols-[minmax(0,320px)_minmax(0,1fr)] grid gap-600 rounded-lg p-500"
          >
            <ReleaseNoteThumbnailField
              noteId={note?.id}
              title={title}
              // CalendarPicker 값("YYYY-MM-DD")은 그대로 파싱하면 UTC 로 읽혀 하루가 밀릴 수 있다
              releasedAt={releasedAt ? `${releasedAt}T00:00:00` : null}
              previewUrl={thumbnail?.url ?? null}
              onSelect={handleSelectThumbnail}
              onRemove={handleRemoveThumbnail}
            />

            <div className="flex flex-col gap-500">
              <div className="flex flex-col gap-200">
                <span className="typo-sub3 text-text-normal">업데이트 일자</span>
                <CalendarPicker value={releasedAt} onChange={setReleasedAt} />
                <p className="typo-caption2 text-text-alternative">
                  기능이 실제로 반영된 날이에요. 목록에서 &quot;YYYY.MM.DD 업데이트&quot;로 보여요.
                </p>
              </div>

              <div className="flex flex-col gap-200">
                <span className="typo-sub3 text-text-normal">목록에 이렇게 보여요</span>
                <div className="border-line flex flex-col gap-100 rounded-md border p-400">
                  <span className="typo-sub2 text-text-strong">
                    {formatReleaseNoteHeading(releasedAt || null)}
                  </span>
                  <span className="typo-body1 text-text-normal">
                    {title || '아래에 제목을 입력해주세요'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      }
    />
  );
}

export { ReleaseNoteForm, type ReleaseNoteFormProps };
