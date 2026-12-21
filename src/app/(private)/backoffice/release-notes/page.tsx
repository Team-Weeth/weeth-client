import Link from 'next/link';

import { ReleaseNoteAdminRow } from '@/components/release-note/ReleaseNoteAdminRow';
import { buttonVariants } from '@/components/ui/Button';
import { releaseNoteServerApi } from '@/lib/apis/releaseNote.server';
import { cn } from '@/lib/cn';
import type { ReleaseNoteStatus } from '@/types/releaseNote';

const STATUS_TABS: { label: string; status?: ReleaseNoteStatus }[] = [
  { label: '전체' },
  { label: '발행됨', status: 'PUBLISHED' },
  { label: '임시저장', status: 'DRAFT' },
];

function toStatus(value?: string): ReleaseNoteStatus | undefined {
  return value === 'PUBLISHED' || value === 'DRAFT' ? value : undefined;
}

interface BackofficeReleaseNotesPageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function BackofficeReleaseNotesPage({
  searchParams,
}: BackofficeReleaseNotesPageProps) {
  const status = toStatus((await searchParams).status);
  const {
    data: { content: notes },
  } = await releaseNoteServerApi.getAdminList({ status, size: 100 });

  return (
    <main className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col gap-600 px-450 py-700">
      <div className="flex flex-wrap items-end justify-between gap-300">
        <div className="flex flex-col gap-100">
          <h1 className="typo-h3 text-text-strong">릴리즈 노트</h1>
          <p className="typo-body2 text-text-alternative">
            공개 업데이트 페이지에 보여줄 노트를 작성하고 관리해요.
          </p>
        </div>
        <Link
          href="/backoffice/release-notes/new"
          className={buttonVariants({ variant: 'primary', size: 'md' })}
        >
          새 노트 작성
        </Link>
      </div>

      <nav aria-label="상태 필터" className="border-line flex gap-400 border-b">
        {STATUS_TABS.map((tab) => {
          const isActive = tab.status === status;
          return (
            <Link
              key={tab.label}
              href={
                tab.status
                  ? `/backoffice/release-notes?status=${tab.status}`
                  : '/backoffice/release-notes'
              }
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'typo-button1 -mb-px border-b-2 py-300 transition-colors',
                isActive
                  ? 'text-text-strong border-current'
                  : 'text-text-alternative hover:text-text-normal border-transparent',
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {notes.length === 0 ? (
        <div className="bg-container-neutral flex flex-col items-center gap-300 rounded-lg py-800">
          <p className="typo-body1 text-text-alternative">해당하는 릴리즈 노트가 없어요.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-300">
          {notes.map((note) => (
            <li key={note.id}>
              <ReleaseNoteAdminRow note={note} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
