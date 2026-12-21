import Link from 'next/link';
import type { ReactNode } from 'react';

import { Header } from '@/components/admin/layout/Header';
import { LNB } from '@/components/admin/layout/LNB';
import { TourMount } from '@/components/tour/TourMount';
import { buttonVariants } from '@/components/ui/Button';
import { getClubFeatures } from '@/flags/club-features/server';
import { cn } from '@/lib/cn';
import { homeServerApi } from '@/lib/apis/home.server';
import { ApiError } from '@/lib/apis/server';
import { AdminScopeProvider, ClubIdSyncer } from '@/providers';
import { UserHydrator } from '@/providers/user-hydrator';

export default async function AdminLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ clubId: string }>;
}>) {
  const { clubId } = await params;

  const forbidden = (
    <div className="flex min-h-screen flex-col items-center justify-center gap-400">
      <p className="typo-body1 text-text-normal">어드민 유저만 접근 할 수 있어요.</p>
      <Link
        href={`/${clubId}/home`}
        className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
      >
        홈으로 돌아가기
      </Link>
    </div>
  );

  let dashboard;
  let features;
  try {
    dashboard = await homeServerApi.getDashboard(clubId);
    const { userInfo } = dashboard.data.myInfo;
    features = await getClubFeatures(clubId, String(userInfo.id));
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      return forbidden;
    }
    throw error;
  }

  const { data } = dashboard;
  const { userInfo } = data.myInfo;
  const { id: resolvedClubId, name: clubName } = data.club;

  if (userInfo.role !== 'ADMIN' && userInfo.role !== 'LEAD') {
    return forbidden;
  }

  return (
    <UserHydrator userInfo={userInfo} clubInfo={{ clubId: resolvedClubId, clubName }}>
      <ClubIdSyncer clubId={clubId}>
        <AdminScopeProvider>
          <div
            data-admin
            className="fixed inset-0 flex flex-col"
            style={{
              paddingTop: 'var(--safe-area-inset-top)',
              paddingLeft: 'var(--safe-area-inset-left)',
              paddingRight: 'var(--safe-area-inset-right)',
              paddingBottom: 'var(--safe-area-inset-bottom)',
            }}
          >
            <Header />
            <div className="flex flex-1 overflow-hidden">
              <LNB />
              <main className="bg-background tablet:touch-auto tablet:overflow-x-auto max-tablet:[scrollbar-width:none] max-tablet:[&::-webkit-scrollbar]:hidden min-h-0 min-w-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
                {children}
              </main>
            </div>
          </div>
          <TourMount clubId={clubId} scope="admin" features={features} />
        </AdminScopeProvider>
      </ClubIdSyncer>
    </UserHydrator>
  );
}
