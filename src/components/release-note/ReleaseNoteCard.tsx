import Link from 'next/link';

import { cn } from '@/lib/cn';
import { formatReleaseNoteHeading } from '@/lib/releaseNote';
import type { ReleaseNoteSummary } from '@/types/releaseNote';

import { ReleaseNoteThumbnail } from './ReleaseNoteThumbnail';

interface ReleaseNoteCardProps {
  className?: string;
  note: ReleaseNoteSummary;
}

/** 썸네일 + "2026.11.02 업데이트" + 제목 + 요약 */
function ReleaseNoteCard({ className, note }: ReleaseNoteCardProps) {
  return (
    <Link
      href={`/release-notes/${note.id}`}
      className={cn('group flex flex-col gap-400', className)}
    >
      <ReleaseNoteThumbnail
        noteId={note.id}
        title={note.title}
        date={note.releasedAt ?? note.publishedAt}
        thumbnailUrl={note.thumbnailUrl}
        className="transition-opacity group-hover:opacity-90"
      />
      <div className="flex flex-col gap-100">
        <h3 className="typo-sub2 text-text-strong group-hover:underline">
          {formatReleaseNoteHeading(note.releasedAt ?? note.publishedAt)}
        </h3>
        <p className="typo-body1 text-text-normal">{note.title}</p>
        <p className="typo-body2 text-text-alternative line-clamp-2">{note.summary}</p>
      </div>
    </Link>
  );
}

export { ReleaseNoteCard, type ReleaseNoteCardProps };
