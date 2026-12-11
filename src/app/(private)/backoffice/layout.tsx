import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import LogoGrayIcon from '@/assets/icons/logo/logo_gray_Origin.svg';
import { releaseNoteServerApi } from '@/lib/apis/releaseNote.server';

export default async function BackofficeLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const platformRole = await releaseNoteServerApi.getMyPlatformRole();
  if (platformRole !== 'DEVELOPER') notFound();

  return (
    <div className="bg-background flex min-h-screen w-full flex-col">
      <header className="bg-container-neutral border-line sticky top-0 z-10 flex items-center justify-between gap-300 border-b px-450 py-300">
        <div className="flex items-center gap-500">
          <Link href="/backoffice" className="flex items-center gap-200">
            <Image src={LogoGrayIcon} alt="" width={28} height={28} />
            <span className="typo-sub3 text-text-strong">Weeth 백오피스</span>
          </Link>
          <nav aria-label="백오피스 메뉴">
            <Link href="/backoffice/release-notes" className="typo-button2 text-brand-primary">
              릴리즈 노트
            </Link>
          </nav>
        </div>
        <Link
          href="/release-notes"
          target="_blank"
          rel="noreferrer"
          className="typo-body2 text-text-alternative hover:text-text-normal transition-colors"
        >
          공개 페이지 보기 ↗
        </Link>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
