'use client';

import { FileList } from '@/components/board/FileList';
import { PostCardBody } from '@/components/board/PostCard/PostCardBody';
import { cn } from '@/lib/cn';
import { extractReleaseNoteAttachments } from '@/lib/releaseNote';

interface ReleaseNoteBodyProps {
  className?: string;
  content: string;
}

function ReleaseNoteBody({ className, content }: ReleaseNoteBodyProps) {
  // 첨부 노드는 본문에서 빈 div 로 렌더되므로, 게시글 상세처럼 본문 아래 목록으로 보여준다
  const attachments = extractReleaseNoteAttachments(content);

  return (
    <div className={cn('flex flex-col gap-400', className)}>
      <PostCardBody content={content} />
      <FileList files={attachments} />
    </div>
  );
}

export { ReleaseNoteBody, type ReleaseNoteBodyProps };
