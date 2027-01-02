import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ReleaseNoteBody } from '@/components/release-note/ReleaseNoteBody';
import { ReleaseNoteCard } from '@/components/release-note/ReleaseNoteCard';
import { ReleaseNoteThumbnail } from '@/components/release-note/ReleaseNoteThumbnail';
import { ReleaseNoteToc } from '@/components/release-note/ReleaseNoteToc';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Divider } from '@/components/ui/Divider';
import { releaseNoteServerApi } from '@/lib/apis/releaseNote.server';
import { cn } from '@/lib/cn';
import { extractReleaseNoteHeadings, formatReleaseNoteHeading } from '@/lib/releaseNote';

const BODY_ID = 'release-note-body';
const OTHER_NOTES_COUNT = 3;

interface ReleaseNoteDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ReleaseNoteDetailPage({ params }: ReleaseNoteDetailPageProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const [note, recent] = await Promise.all([
    releaseNoteServerApi.getById(Number(id)),
    releaseNoteServerApi.getList({ size: OTHER_NOTES_COUNT + 1 }),
  ]);
  if (!note) notFound();

  const heading = formatReleaseNoteHeading(note.releasedAt ?? note.publishedAt);
  const headings = extractReleaseNoteHeadings(note.content);
  // 소제목(h1~h3)이 없으면 목차 열을 비워두지 않고 본문을 가운데 둔다
  const hasToc = headings.length > 0;
  const otherNotes = recent.data.content
    .filter((item) => item.id !== note.id)
    .slice(0, OTHER_NOTES_COUNT);

  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-[80px] bg-white px-450 pt-600 pb-[80px]">
      <div
        className={cn(
          'grid gap-700',
          hasToc ? 'desktop:grid-cols-[minmax(0,1fr)_220px]' : 'mx-auto w-full max-w-[848px]',
        )}
      >
        <article className="flex min-w-0 flex-col gap-500">
          <Breadcrumb>
            <BreadcrumbList showHome={false}>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/release-notes" className="typo-caption1 text-text-alternative">
                    업데이트 노트
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{note.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <ReleaseNoteThumbnail
            noteId={note.id}
            title={note.title}
            date={note.releasedAt ?? note.publishedAt}
            thumbnailUrl={note.thumbnailUrl}
            priority
            sizes="(min-width: 1440px) 848px, (min-width: 1100px) 1064px, 100vw"
          />

          <header className="flex flex-col gap-200">
            <h1 className="typo-h2 text-text-strong">{note.title}</h1>
            <p className="typo-sub3 text-text-alternative">{heading}</p>
          </header>

          <Divider />

          <div id={BODY_ID} className="[&_:is(h1,h2,h3)]:scroll-mt-[96px]">
            <ReleaseNoteBody content={note.content} />
          </div>
        </article>

        {hasToc && (
          <aside className="desktop:block hidden">
            <ReleaseNoteToc headings={headings} bodyId={BODY_ID} className="sticky top-[96px]" />
          </aside>
        )}
      </div>

      {otherNotes.length > 0 && (
        <section aria-labelledby="other-updates" className="flex flex-col gap-500">
          <div className="flex items-center justify-between gap-300">
            <h2 id="other-updates" className="typo-h3 text-text-strong">
              다른 업데이트
            </h2>
            <Link
              href="/release-notes"
              className="typo-body2 text-text-alternative hover:text-text-normal transition-colors"
            >
              전체 보기
            </Link>
          </div>
          <ul className="tablet:grid-cols-2 desktop:grid-cols-3 grid gap-500">
            {otherNotes.map((item) => (
              <li key={item.id}>
                <ReleaseNoteCard note={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
