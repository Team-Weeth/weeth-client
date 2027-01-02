import { apiClient } from '@/lib/apis/client';
import { parseApiError } from '@/lib/error';
import { waxDeviceToken } from '@/lib/minigame/waxIdentity';
import type { ApiResponse } from '@/types/common';
import type { WaxGroup, WaxGroupRanking, WaxGroupsRanking } from '@/types/wax';

/** 로그인 없이 쓰는 자유 그룹 API. 기기 토큰은 내 순위와 하루 생성 한도 확인용 */
export const waxGroupApi = {
  create: (name: string, token: string) =>
    apiClient.post<ApiResponse<WaxGroup>>(
      '/minigame/wax/groups',
      { name },
      { headers: { 'X-Wax-Token': token } },
    ),
  /** 그룹끼리 겨루는 랭킹. `groupId`가 있으면 그 그룹의 순위도 함께 조회 */
  getGroupsRanking: (groupId: string | null) =>
    apiClient.get<ApiResponse<WaxGroupsRanking>>('/minigame/wax/groups/rankings', {
      params: groupId ? { groupId } : undefined,
    }),
  getRanking: (groupId: string, token: string) =>
    apiClient.get<ApiResponse<WaxGroupRanking>>('/minigame/wax/groups/members/rankings', {
      params: { groupId },
      headers: { 'X-Wax-Token': token },
    }),
};

/** 그룹 생성. 실패하면 화면에 그대로 보여줄 문구 반환 */
export async function createWaxGroup(
  name: string,
): Promise<{ group: WaxGroup; error: null } | { group: null; error: string }> {
  try {
    const response = await waxGroupApi.create(name, waxDeviceToken());
    return { group: response.data.data, error: null };
  } catch (cause) {
    // 하루 생성 한도(429)만 서버 문구로 안내
    const parsed = parseApiError(cause);
    return {
      group: null,
      error:
        parsed?.status === 429
          ? parsed.message
          : '팀을 만들지 못했어요. 잠시 후 다시 시도해주세요.',
    };
  }
}
