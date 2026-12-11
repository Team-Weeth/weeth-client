import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { getClubFeatures } from '@/flags/club-features/server';
import { ClubFeatureProvider } from '@/providers/club-feature-provider';
import { toURLSearchParams } from '@/utils/shared/url';

export const metadata: Metadata = { title: '운영진 · 일정 관리' };

interface SchedulePageProps {
  params: Promise<{ clubId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function SchedulePage({ params, searchParams }: SchedulePageProps) {
  const { clubId } = await params;
  const resolvedSearchParams = await searchParams;

  // 목록형 화면이 이 경로에 있던 때의 `?tab=` 링크를 일정 모아보기로 연결
  if (resolvedSearchParams.tab !== undefined) {
    redirect(`/${clubId}/admin/schedule/overview?${toURLSearchParams(resolvedSearchParams)}`);
  }

  // 일정 상세에서 여는 멤버 상세가 경고 사용 여부(`warningEnabled`)를 읽으므로 provider 필요
  const features = await getClubFeatures(clubId);

  return (
    <ClubFeatureProvider key={clubId} features={features}>
      <ScheduleManagementContent />
    </ClubFeatureProvider>
  );
}
