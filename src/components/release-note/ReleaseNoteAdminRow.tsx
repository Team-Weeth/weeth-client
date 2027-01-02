import Link from 'next/link';

import { ReleaseNoteDeleteButton } from '@/components/release-note/ReleaseNoteDeleteButton';
import { ReleaseNoteStatusBadge } from '@/components/release-note/ReleaseNoteStatusBadge';
import { ReleaseNoteThumbnail } from '@/components/release-note/ReleaseNoteThumbnail';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatReleaseNoteDate, formatReleaseNoteHeading } from '@/lib/releaseNote';
import type { ReleaseNoteSummary } from '@/types/releaseNote';

interface ReleaseNoteAdminRowProps {
  className?: string;
  note: ReleaseNoteSummary;
}

/** 백오피스 목록 한 줄: 썸네일 + 상태/제목/요약 + 동작 */
function ReleaseNoteAdminRow({ className, note }: ReleaseNoteAdminRowProps) {
  const editHref = `/backoffice/release-notes/${note.id}/edit`;
  const isPublished = note.status === 'PUBLISHED';

  return (
    <div
      className={cn(
        'bg-container-neutral tablet:flex-row tablet:items-center flex flex-col gap-400 rounded-lg p-400',
        className,
      )}
    >
      <Link href={editHref} className="tablet:w-[200px] shrink-0" tabIndex={-1} aria-hidden>
        <ReleaseNoteThumbnail
          compact
          noteId={note.id}
          title={note.title}
          date={note.releasedAt}
          thumbnailUrl={note.thumbnailUrl}
          sizes="200px"
          className="rounded-md"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-100">
        <div className="flex items-center gap-200">
          <ReleaseNoteStatusBadge status={note.status} />
          <span className="typo-caption2 text-text-alternative">
            {formatReleaseNoteHeading(note.releasedAt)}
          </span>
        </div>
        <Link href={editHref} className="typo-sub3 text-text-strong truncate hover:underline">
          {note.title}
        </Link>
        <p className="typo-body2 text-text-alternative line-clamp-1">{note.summary}</p>
        <p className="typo-caption2 text-text-disabled">
          {isPublished
            ? `발행 ${formatReleaseNoteDate(note.publishedAt)}`
            : '아직 발행되지 않았어요'}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-200">
        {isPublished && (
          <Link
            href={`/release-notes/${note.id}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'tertiary', size: 'sm' })}
          >
            공개 페이지
          </Link>
        )}
        <Link href={editHref} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          수정
        </Link>
        <ReleaseNoteDeleteButton noteId={note.id} />
      </div>
    </div>
  );
}

export { ReleaseNoteAdminRow, type ReleaseNoteAdminRowProps };
