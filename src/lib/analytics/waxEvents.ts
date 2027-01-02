import { trackGA } from '@/lib/analytics/ga';

/** 게임에 들어온 경로. 공개 페이지(/play/wax)는 public, 동아리 이벤트 페이지(/{clubId}/event)는 club. */
export type WaxEntry = 'public' | 'club';

/** 게임 안에서 Weeth 링크가 있는 위치. 교실 배지(badge)·도움말(help)·나가기 모달(exit)·그룹 랭킹(group). */
export type WaxWeethPlacement = 'badge' | 'help' | 'exit' | 'group';

/** 입장할 때의 자유 그룹. 공유 링크로 옴(link)·직접 만들었거나 지난번 그룹(saved)·없음(none) */
export type WaxGroupEntry = 'link' | 'saved' | 'none';

/** 그룹 링크를 기기 공유 창(native)으로 열었는지 복사(copy)했는지 */
export type WaxShareMethod = 'native' | 'copy';

/** 본 랭킹. 그룹 간 랭킹(group)과 그 아래 펼치는 우리 그룹 안의 순위(members) 구분 */
export type WaxRankingView = 'daily' | 'weekly' | 'group' | 'members';

/**
 * 랭킹을 보게 된 방법. 창을 열 때 처음 보인 탭(open)·직접 누름(tab)·게임 중 오늘 랭킹 배지(hud)
 * 처음 보이는 탭은 누르지 않아도 세지므로 탭끼리 비교할 때는 tab만 사용
 */
export type WaxRankingTrigger = 'open' | 'tab' | 'hud';

/** 왁뿌볼 첫 입장 성공. 자동 재접속은 세지 않는다. 기기 토큰은 보내지 않는다. */
export function trackWaxJoin({ entry, group }: { entry: WaxEntry; group: WaxGroupEntry }) {
  trackGA('wax_join', { wax_entry: entry, wax_group: group });
}

/** 자유 그룹 생성 성공. 그룹 이름과 id는 보내지 않음 */
export function trackWaxGroupCreate({ entry }: { entry: WaxEntry }) {
  trackGA('wax_group_create', { wax_entry: entry });
}

/** 그룹 공유 버튼 클릭. 실제로 보냈는지는 알 수 없음 */
export function trackWaxGroupShare({ method }: { method: WaxShareMethod }) {
  trackGA('wax_group_share', { wax_share_method: method });
}

/** 게임 안의 Weeth 링크 클릭. */
export function trackWaxWeethClick({ placement }: { placement: WaxWeethPlacement }) {
  trackGA('wax_weeth_click', { wax_placement: placement });
}

/** 랭킹 조회. 덜 보는 탭을 빼거나 순서를 바꿀지 판단하는 데 사용 */
export function trackWaxRankingView({
  view,
  trigger,
}: {
  view: WaxRankingView;
  trigger: WaxRankingTrigger;
}) {
  trackGA('wax_ranking_view', { wax_ranking_tab: view, wax_ranking_trigger: trigger });
}
