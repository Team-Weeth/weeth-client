import { trackGA } from '@/lib/analytics/ga';

/** 게임에 들어온 경로. 공개 페이지(/play/wax)는 public, 동아리 이벤트 페이지(/{clubId}/event)는 club. */
export type WaxEntry = 'public' | 'club';

/** 게임 안에서 Weeth 링크가 있는 위치. 교실 배지(badge)·도움말(help)·나가기 모달(exit). */
export type WaxWeethPlacement = 'badge' | 'help' | 'exit';

/** 왁뿌볼 첫 입장 성공. 자동 재접속은 세지 않는다. 기기 토큰은 보내지 않는다. */
export function trackWaxJoin({ entry }: { entry: WaxEntry }) {
  trackGA('wax_join', { wax_entry: entry });
}

/** 게임 안의 Weeth 링크 클릭. */
export function trackWaxWeethClick({ placement }: { placement: WaxWeethPlacement }) {
  trackGA('wax_weeth_click', { wax_placement: placement });
}
