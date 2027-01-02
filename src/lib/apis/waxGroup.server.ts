import 'server-only';

import { API_BASE_PATH } from '@/constants/api';
import type { ApiResponse } from '@/types/common';
import type { WaxGroupRanking } from '@/types/wax';

/**
 * 링크 미리보기에 넣을 팀 이름. 없는 팀이거나 조회에 실패하면 null
 * 비로그인 화면이라, 토큰 갱신으로 리다이렉트할 수 있는 apiServer 대신 토큰 없이 요청
 */
export async function getWaxGroupName(groupId: string): Promise<string | null> {
  try {
    const query = new URLSearchParams({ groupId });
    const response = await fetch(
      `${API_BASE_PATH}/minigame/wax/groups/members/rankings?${query.toString()}`,
      {
        next: { revalidate: 300 },
        // 서버가 느려도 링크 미리보기와 페이지 응답이 함께 밀리지 않도록 제한
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!response.ok) return null;
    const body: ApiResponse<WaxGroupRanking> = await response.json();
    return body.data.group.name;
  } catch {
    return null;
  }
}
