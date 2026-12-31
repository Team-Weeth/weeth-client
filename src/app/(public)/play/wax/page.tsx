import type { Metadata } from 'next';
import { WaxGame } from '@/components/minigame/wax/WaxGame';
import { WaxPaused } from '@/components/minigame/wax/WaxPaused';
import { isWaxEnabled } from '@/flags/wax/server';
import { getWaxGroupName } from '@/lib/apis/waxGroup.server';
import { parseWaxGroupId } from '@/lib/minigame/waxGroup';

const TITLE = '교수님 몰래 왁뿌볼';
const DESCRIPTION = '복도를 걸어 강의실에 들어가 교수님 몰래 왁뿌볼을 깨보세요. by Weeth';
const GROUP_DESCRIPTION = '이번 주에 누가 가장 많이 깰까요? 로그인 없이 바로 겨뤄보세요. by Weeth';
const OG_IMAGE = { url: '/assets/og/wax-og-image.png', width: 1200, height: 630, alt: TITLE };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ group?: string | string[] }>;
}): Promise<Metadata> {
  const { group } = await searchParams;
  const groupId = typeof group === 'string' ? parseWaxGroupId(group) : null;
  const name = groupId && (await getWaxGroupName(groupId));
  const title = name ? `${name} 왁뿌볼 랭킹` : TITLE;
  const description = name ? GROUP_DESCRIPTION : DESCRIPTION;
  return {
    // 문서 제목은 분석 도구가 자동 수집하므로 그룹 이름은 미리보기 제목에만 표시
    title: TITLE,
    description,
    openGraph: { title, description, images: [OG_IMAGE], type: 'website', locale: 'ko_KR' },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
  };
}

// 운영 스위치를 요청마다 읽어야 배포 없이 바로 닫힌다.
export const dynamic = 'force-dynamic';

export default async function WaxPage() {
  // 꺼져 있으면 게임 컴포넌트를 아예 내려보내지 않아 WebSocket 연결도 생기지 않는다.
  if (!(await isWaxEnabled())) return <WaxPaused />;
  return <WaxGame />;
}
