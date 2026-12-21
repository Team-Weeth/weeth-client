import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import LogoGrayIcon from '@/assets/icons/logo/logo_gray_Origin.svg';
import { cn } from '@/lib/cn';

import { ReleaseNoteSearch } from './ReleaseNoteSearch';

interface ReleaseNoteHeaderProps {
  className?: string;
}

function ReleaseNoteHeader({ className }: ReleaseNoteHeaderProps) {
  return (
    <header
      className={cn(
        'bg-background border-line tablet:flex-nowrap sticky top-0 z-10 flex flex-wrap items-center justify-between gap-300 border-b px-450 py-300',
        className,
      )}
    >
      <Link href="/release-notes" className="flex shrink-0 items-center gap-200">
        <Image src={LogoGrayIcon} alt="" width={32} height={32} />
        <span className="typo-sub1 text-text-strong">Weeth 업데이트</span>
      </Link>
      <Suspense>
        <ReleaseNoteSearch className="tablet:max-w-[360px]" />
      </Suspense>
    </header>
  );
}

export { ReleaseNoteHeader, type ReleaseNoteHeaderProps };
