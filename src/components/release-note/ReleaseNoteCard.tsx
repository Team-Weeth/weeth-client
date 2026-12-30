import Link from 'next/link';

import { cn } from '@/lib/cn';
import type { ReleaseNoteSummary } from '@/types/releaseNote';

import { ReleaseNoteThumbnail } from './ReleaseNoteThumbnail';

interface ReleaseNoteCardProps {
  className?: string;
  note: ReleaseNoteSummary;
}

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
        <h3 className="typo-sub1 text-text-strong group-hover:underline">{note.title}</h3>
        <p className="typo-body2 text-text-alternative line-clamp-2">{note.summary}</p>
      </div>
    </Link>
  );
}

export { ReleaseNoteCard, type ReleaseNoteCardProps };
