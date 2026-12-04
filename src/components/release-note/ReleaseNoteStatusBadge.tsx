import { Tag } from '@/components/ui/tag';
import type { ReleaseNoteStatus } from '@/types/releaseNote';

const STATUS_LABEL: Record<ReleaseNoteStatus, string> = {
  PUBLISHED: '발행됨',
  DRAFT: '임시저장',
};

interface ReleaseNoteStatusBadgeProps {
  className?: string;
  status: ReleaseNoteStatus;
}

function ReleaseNoteStatusBadge({ className, status }: ReleaseNoteStatusBadgeProps) {
  return (
    <Tag variant={status === 'PUBLISHED' ? 'complete' : 'end'} className={className}>
      {STATUS_LABEL[status]}
    </Tag>
  );
}

export { ReleaseNoteStatusBadge, STATUS_LABEL as RELEASE_NOTE_STATUS_LABEL };
export type { ReleaseNoteStatusBadgeProps };
