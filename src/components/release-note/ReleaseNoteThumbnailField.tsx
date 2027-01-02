'use client';

import { useRef } from 'react';

import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { toastError } from '@/stores/useToastStore';

import { ReleaseNoteThumbnail } from './ReleaseNoteThumbnail';

const THUMBNAIL_MAX_SIZE = 5 * 1024 * 1024;
const THUMBNAIL_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

interface ReleaseNoteThumbnailFieldProps {
  className?: string;
  /** 기본 이미지 선택용. 새 노트는 아직 id 가 없다 */
  noteId?: number;
  title: string;
  /** 기본 이미지에 얹을 날짜 (ISO) */
  releasedAt: string | null;
  previewUrl: string | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

function ReleaseNoteThumbnailField({
  className,
  noteId,
  title,
  releasedAt,
  previewUrl,
  onSelect,
  onRemove,
}: ReleaseNoteThumbnailFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 같은 파일을 다시 고를 수 있도록 비운다
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toastError('이미지 파일만 올릴 수 있어요.');
      return;
    }
    if (file.size > THUMBNAIL_MAX_SIZE) {
      toastError('썸네일은 5MB 이하로 올려주세요.');
      return;
    }
    onSelect(file);
  };

  return (
    <div className={cn('flex flex-col gap-300', className)}>
      <span className="typo-sub3 text-text-normal">썸네일</span>
      <ReleaseNoteThumbnail
        noteId={noteId}
        title={title || '제목을 입력해주세요'}
        date={releasedAt}
        thumbnailUrl={previewUrl}
      />
      <div className="flex items-center gap-200">
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          {previewUrl ? '이미지 변경' : '이미지 선택'}
        </Button>
        {previewUrl && (
          <Button variant="tertiary" size="sm" onClick={onRemove}>
            삭제
          </Button>
        )}
      </div>
      <p className="typo-caption2 text-text-alternative">
        1.91:1 비율 권장 (예: 1650×864), 5MB 이하. 없으면 기본 이미지가 보여요.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={THUMBNAIL_ACCEPT}
        className="hidden"
        aria-label="썸네일 이미지 선택"
        onChange={handleChange}
      />
    </div>
  );
}

export { ReleaseNoteThumbnailField, type ReleaseNoteThumbnailFieldProps };
