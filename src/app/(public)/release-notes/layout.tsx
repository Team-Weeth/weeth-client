import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';

import { ReleaseNoteHeader } from '@/components/release-note/ReleaseNoteHeader';
import { isReleaseNotesVisible } from '@/flags/release-notes/server';

export default async function ReleaseNotesLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  // 서비스 전체 스위치가 꺼져 있으면 목록과 상세 모두 직접 주소로도 열리지 않는다
  if (!(await isReleaseNotesVisible())) notFound();

  return (
    <div className="flex min-h-screen w-full flex-col">
      <ReleaseNoteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
