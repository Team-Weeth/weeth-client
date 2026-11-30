import type { ReactNode } from 'react';

import { ReleaseNoteHeader } from '@/components/release-note/ReleaseNoteHeader';

export default function ReleaseNotesLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-screen w-full flex-col">
      <ReleaseNoteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
