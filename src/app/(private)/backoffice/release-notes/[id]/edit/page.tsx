import { notFound } from 'next/navigation';

import { ReleaseNoteForm } from '@/components/release-note/ReleaseNoteForm';
import { releaseNoteServerApi } from '@/lib/apis/releaseNote.server';

interface EditReleaseNotePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditReleaseNotePage({ params }: EditReleaseNotePageProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const note = await releaseNoteServerApi.getAdminById(Number(id));
  if (!note) notFound();

  return (
    <main className="flex w-full flex-1 flex-col">
      <ReleaseNoteForm note={note} />
    </main>
  );
}
