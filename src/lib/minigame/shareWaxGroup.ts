import { trackWaxGroupShare } from '@/lib/analytics/waxEvents';
import { waxGroupUrl } from '@/lib/minigame/waxGroup';
import { copyTextToClipboard } from '@/utils/shared/clipboard';

/** 그룹 링크 공유. 휴대폰은 공유 창, PC는 복사. 취소하거나 복사에 실패하면 false */
export async function shareWaxGroup(groupId: string, name: string) {
  const url = waxGroupUrl(groupId);
  // PC 브라우저의 공유 창은 메신저로 이어지지 않는 경우가 많아 터치 기기에서만 사용
  const native =
    typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  trackWaxGroupShare({ method: native ? 'native' : 'copy' });
  if (native) {
    try {
      await navigator.share({ title: `${name} 왁뿌볼 랭킹`, url });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
    }
  }
  return copyTextToClipboard(url, { successMessage: '팀 링크를 복사했어요.' });
}
