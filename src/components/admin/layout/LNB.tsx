'use client';

import { useLayoutEffect } from 'react';
import { useParams, usePathname } from 'next/navigation';
import AdminForumIcon from '@/assets/icons/admin/ic_admin_forum.svg';
import AdminCalendarIcon from '@/assets/icons/admin/ic_admin_calendar.svg';
import AdminSettingIcon from '@/assets/icons/admin/ic_admin_setting.svg';
import AdminDuesIcon from '@/assets/icons/admin/ic_admin_dues.svg';
import AdminAttendanceCalendarIcon from '@/assets/icons/admin/ic_admin_attendance_calendar.svg';
import AdminPenaltyIcon from '@/assets/icons/admin/ic_admin_penalty.svg';
import ExitIcon from '@/assets/icons/exit.svg';
import PeopleIcon from '@/assets/icons/people.svg';

import { TooltipProvider } from '@/components/ui/Tooltip';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';
import { CollapsedDivider } from '@/components/admin/layout/CollapsedDivider';
import { LNBLogoutModal } from '@/components/admin/layout/LNBLogoutModal';
import { LNBProfile } from '@/components/admin/layout/LNBProfile';
import { NavSection } from '@/components/admin/layout/NavSection';
import { NavItem } from '@/components/admin/layout/NavItem';
import { MemberNavGroup } from '@/components/admin/layout/MemberNavGroup';
import { useAdminLNBActions, useAdminLNBCollapsed } from '@/stores/useAdminLNBStore';
import { trackAdminExit } from '@/lib/analytics/navigationEvents';
import { BREAKPOINTS } from '@/constants/shared/breakpoints';

function LNB() {
  const pathname = usePathname();
  const { clubId } = useParams<{ clubId: string }>();
  const isBelowDesktop = useMediaQuery(`(max-width: ${BREAKPOINTS.desktop - 0.02}px)`);
  const collapsed = useAdminLNBCollapsed();
  const { setCollapsed } = useAdminLNBActions();

  // 브레이크포인트를 넘나들 때 기본 접힘 상태를 동기화
  useLayoutEffect(() => {
    setCollapsed(isBelowDesktop);
  }, [isBelowDesktop, setCollapsed]);

  const servicePath = `/${clubId}/home`;

  const managementNavItems = [
    { id: 'member', icon: PeopleIcon, label: '멤버 관리', path: `/${clubId}/admin/member` },
    {
      id: 'schedule',
      icon: AdminCalendarIcon,
      label: '일정 관리',
      path: `/${clubId}/admin/schedule`,
    },
    {
      id: 'attendance',
      icon: AdminAttendanceCalendarIcon,
      label: '출석 관리',
      path: `/${clubId}/admin/attendance`,
    },
    { id: 'board', icon: AdminForumIcon, label: '게시판 관리', path: `/${clubId}/admin/board` },
    { id: 'dues', icon: AdminDuesIcon, label: '회비 관리', path: `/${clubId}/admin/dues` },
    {
      id: 'penalty',
      icon: AdminPenaltyIcon,
      label: '페널티 관리',
      path: `/${clubId}/admin/penalty`,
    },
  ];

  const infoNavItems = [
    {
      id: 'club-info',
      icon: AdminSettingIcon,
      label: '동아리 정보',
      path: `/${clubId}/admin/club-info`,
    },
  ];

  const managementNavNodes = managementNavItems.map(({ id, icon, label, path }) =>
    id === 'member' ? (
      <MemberNavGroup key={id} clubId={clubId} pathname={pathname} collapsed={collapsed} />
    ) : (
      <NavItem
        key={id}
        icon={icon}
        label={label}
        path={path}
        isActive={pathname.startsWith(path)}
        collapsed={collapsed}
      />
    ),
  );

  const infoNavNodes = infoNavItems.map(({ id, icon, label, path }) => (
    <NavItem
      key={id}
      icon={icon}
      label={label}
      path={path}
      isActive={pathname.startsWith(path)}
      collapsed={collapsed}
    />
  ));

  const exitNavNode = (
    <NavItem
      icon={ExitIcon}
      label="Weeth로 이동"
      path={servicePath}
      collapsed={collapsed}
      onClick={() => {
        trackAdminExit(clubId, 'lnb');
        window.open(servicePath, 'weeth-user');
      }}
    />
  );

  return (
    <TooltipProvider>
      <nav
        className={cn(
          // 창이 낮아 메뉴가 넘치면 눌리는 대신 세로 스크롤로 처리한다.
          'bg-background tablet:flex scrollbar-none hidden h-full shrink-0 flex-col overflow-x-hidden overflow-y-auto transition-[width] duration-200',
          collapsed ? 'w-22' : 'w-60',
        )}
      >
        <div
          className={cn(
            'flex shrink-0 items-start self-stretch pt-300 pb-100',
            !collapsed && 'px-400',
          )}
        >
          <LNBLogoutModal collapsed={collapsed} />
        </div>

        {collapsed ? (
          <div className="border-line flex shrink-0 flex-col border-t border-b">
            <NavSection collapsed={collapsed}>{managementNavNodes}</NavSection>
          </div>
        ) : (
          <>
            <CollapsedDivider collapsed={collapsed} />
            <NavSection collapsed={collapsed}>{managementNavNodes}</NavSection>
          </>
        )}

        {collapsed ? (
          <div className="border-line flex shrink-0 flex-col items-center justify-center gap-100 self-stretch border-b p-400">
            {infoNavNodes}
          </div>
        ) : (
          <>
            <CollapsedDivider collapsed={collapsed} />
            <NavSection collapsed={collapsed}>{infoNavNodes}</NavSection>
          </>
        )}

        {collapsed ? (
          <div className="flex shrink-0 flex-col items-center justify-center gap-100 self-stretch p-400">
            {exitNavNode}
          </div>
        ) : (
          <>
            <CollapsedDivider collapsed={collapsed} />
            <NavSection collapsed={collapsed}>{exitNavNode}</NavSection>
          </>
        )}

        <div
          className={cn(
            'flex shrink-0 grow flex-col items-start justify-end gap-200 self-stretch',
            collapsed ? 'px-200 py-400' : 'px-450 py-400',
          )}
        >
          <LNBProfile collapsed={collapsed} />
        </div>
      </nav>
    </TooltipProvider>
  );
}

export { LNB };
