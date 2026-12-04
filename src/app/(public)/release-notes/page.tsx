import { ReleaseNoteCard } from '@/components/release-note/ReleaseNoteCard';
import { ReleaseNotePagination } from '@/components/release-note/ReleaseNotePagination';
import { releaseNoteServerApi } from '@/lib/apis/releaseNote.server';

interface ReleaseNotesPageProps {
  searchParams: Promise<{ q?: string; page?: string }>;
}

function toPageIndex(value?: string) {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? page - 1 : 0;
}

export default async function ReleaseNotesPage({ searchParams }: ReleaseNotesPageProps) {
  const { q, page: pageParam } = await searchParams;
  const keyword = q?.trim() ?? '';
  const page = toPageIndex(pageParam);
  const {
    data: { content: notes, hasNext },
  } = await releaseNoteServerApi.getList({ keyword, page });

  const isSearching = keyword.length > 0;

  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-700 px-450 pt-700 pb-[80px]">
      <section className="flex flex-col gap-200">
        <h1 className="typo-h2 text-text-strong">
          {isSearching ? `'${keyword}' 검색 결과` : '업데이트 노트'}
        </h1>
        {!isSearching && (
          <p className="typo-body1 text-text-alternative">
            Weeth는 멈추지 않아요. 매번 새로워지는 Weeth의 기능들을 만나보세요!
          </p>
        )}
      </section>

      {notes.length === 0 ? (
        <p className="typo-body1 text-text-alternative py-800 text-center">
          {isSearching ? '검색 결과가 없어요.' : '아직 등록된 업데이트 소식이 없어요.'}
        </p>
      ) : (
        <ul className="tablet:grid-cols-2 desktop:grid-cols-3 grid gap-x-500 gap-y-700">
          {notes.map((note) => (
            <li key={note.id}>
              <ReleaseNoteCard note={note} />
            </li>
          ))}
        </ul>
      )}

      <ReleaseNotePagination page={page} hasNext={hasNext} keyword={keyword} />
    </main>
  );
}
