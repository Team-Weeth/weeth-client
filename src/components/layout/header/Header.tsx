'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import LogoGrayIcon from '@/assets/icons/logo/logo_gray_Origin.svg';
import ExitToAppIcon from '@/assets/icons/exit_to_app.svg';
import { isMemberDetailPath } from '@/constants/member';
import { shouldHideMobileHeaderOnMyPage } from '@/constants/mypage/routes';
import { cn } from '@/lib/cn';
import { useClubName, useUserProfileImageUrl } from '@/stores';
import { PostingActions } from './PostingActions';
import { DefaultActions } from './DefaultActions';
import { MobileNavSheet } from './MobileNavSheet';
import { MobileWriteButton } from './MobileWriteButton';
import { buttonVariants } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AvatarMenuButton } from '@/components/layout/header/AvatarMenuButton';
import { useDuesVisibility } from '@/hooks/queries';
import { useIsAdmin } from '@/hooks/shared';
import { CalendarMobileHeader } from '@/components/calendar/CalendarMobileHeader';
import { WaxEventTopBanner } from '@/components/wax-event/WaxEventTopBanner';
import { WAX_EVENT_COPY, getWaxEventPath } from '@/constants/waxEvent';
import { useClubFeatures } from '@/providers/club-feature-provider';

interface HeaderProps {
  isMain?: boolean;
}

const Logo = ({ width = 32, href }: { width?: number; href: string }) => (
  <Link href={href} aria-label="홈으로 이동" className="inline-flex">
    <Image src={LogoGrayIcon} alt="logo" width={width} height={32} className="cursor-pointer" />
  </Link>
);

export default function Header({ isMain = true }: HeaderProps) {
  const pathname = usePathname();
  const { clubId } = useParams<{ clubId: string }>();
  const clubName = useClubName();
  const profileImageUrl = useUserProfileImageUrl();
  const { isAdmin } = useIsAdmin();
  const { data: duesVisibility } = useDuesVisibility();
  const { waxEventEnabled } = useClubFeatures();
  const isDuesVisible = duesVisibility?.visible === true;
  const isPostingPage = pathname.includes('/write') || /\/board\/edit\/\d+$/.test(pathname);
  const shouldHideMobileHeader =
    shouldHideMobileHeaderOnMyPage(pathname, clubId) || isMemberDetailPath(pathname, clubId);

  const NAV_ITEMS = [
    { id: 'board', label: '게시판', href: `/${clubId}/board` },
    { id: 'attendance', label: '출석', href: `/${clubId}/attendance` },
    { id: 'calendar', label: '캘린더', href: `/${clubId}/calendar` },
    { id: 'member', label: '멤버', href: `/${clubId}/member` },
    ...(isDuesVisible ? [{ id: 'dues', label: '회비', href: `/${clubId}/dues` }] : []),
    ...(waxEventEnabled
      ? [{ id: 'event', label: WAX_EVENT_COPY.navLabel, href: getWaxEventPath(clubId) }]
      : []),
  ] as const;
  const [visible, setVisible] = useState(true);
  const lastScrollY = useRef(0);
  const leftColRef = useRef<HTMLDivElement>(null);
  const [leftColWidth, setLeftColWidth] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      const shouldShow = currentY < 10 || currentY < lastScrollY.current;

      lastScrollY.current = currentY;

      setVisible((prev) => {
        if (prev === shouldShow) return prev;
        return shouldShow;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!isMain) return;
    const el = leftColRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setLeftColWidth(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMain]);

  return (
    <div
      className={cn(
        'bg-background pt-safe sticky top-0 z-[70] w-full transition-transform duration-300 ease-in-out has-[[data-top-banner]]:pt-0',
        visible ? 'translate-y-0' : '-translate-y-full',
      )}
    >
      {isMain && waxEventEnabled && (
        <WaxEventTopBanner href={getWaxEventPath(clubId)} hideOnMobile={shouldHideMobileHeader} />
      )}
      {!shouldHideMobileHeader && (
        <header className="tablet:hidden bg-background flex items-center justify-between gap-100 py-3 pr-450 pl-200">
          <CalendarMobileHeader>
            {isMain && (
              <div className="flex min-w-0 items-center justify-center gap-100">
                <MobileNavSheet />
                <span className="typo-sub1 text-text-normal min-w-0 truncate px-1">{clubName}</span>
              </div>
            )}
            {isMain && clubId && (
              <div className="flex items-center justify-center gap-200">
                {isPostingPage ? (
                  <PostingActions />
                ) : (
                  <>
                    <MobileWriteButton />
                    {isAdmin && (
                      <Link
                        href={`/${clubId}/admin`}
                        aria-label="운영진 페이지로 이동"
                        className={cn(
                          buttonVariants({ variant: 'tertiary', size: 'icon-md' }),
                          'motion-reduce:transition-none',
                        )}
                      >
                        <Icon src={ExitToAppIcon} size={24} className="text-icon-normal" />
                      </Link>
                    )}
                    <AvatarMenuButton profileImageUrl={profileImageUrl} />
                  </>
                )}
              </div>
            )}
          </CalendarMobileHeader>
        </header>
      )}
      <header
        className={cn(
          'bg-background tablet:flex tablet:justify-between hidden w-full items-center px-5 py-3',
          isMain && 'tablet:relative',
        )}
      >
        <div ref={leftColRef} className="flex shrink-0 items-center gap-4 pr-[14px]">
          <Logo href={isMain ? `/${clubId}/home` : '/'} />

          {!isMain && (
            <>
              {/* TODO: 추후  href 수정 필요 */}
              <Link
                href="#"
                className="typo-button1 text-text-alternative hover:text-text-normal transition-colors"
              >
                서비스소개
              </Link>
              <Link
                href="#"
                className="typo-button1 text-text-alternative hover:text-text-normal transition-colors"
              >
                가입문의
              </Link>
            </>
          )}
          {isMain &&
            NAV_ITEMS.map(({ id, label, href }) => {
              const isActive = pathname.startsWith(href);
              return (
                <Link
                  key={id}
                  href={href}
                  className={`typo-button1 shrink-0 py-200 transition-colors ${
                    isActive
                      ? 'text-brand-primary'
                      : 'text-text-alternative hover:text-brand-primary'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
        </div>
        {isMain && (
          <span
            className="typo-sub2 absolute left-1/2 -translate-x-1/2 truncate text-center text-neutral-700"
            style={{ maxWidth: `calc(100% - ${(leftColWidth + 16) * 2}px)` }}
          >
            {clubName}
          </span>
        )}
        {isMain && (
          <div className="flex shrink-0 items-center justify-end">
            {isPostingPage ? <PostingActions /> : <DefaultActions />}
          </div>
        )}
      </header>
    </div>
  );
}
