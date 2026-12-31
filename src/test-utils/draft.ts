import { isLeavingForSessionExpired } from '@/lib/auth/sessionExpired';
import { useUserStore } from '@/stores/useUserStore';

/**
 * 로그인 만료로 페이지 전체가 이동한 상황 재현. 보존본이 남은 채 화면만 사라짐
 * 테스트 파일에서 `@/lib/auth/sessionExpired`를 `isLeavingForSessionExpired: jest.fn()`으로 mock해야 사용 가능
 */
function leaveForSessionExpired(unmount: () => void) {
  jest.mocked(isLeavingForSessionExpired).mockReturnValue(true);
  unmount();
  jest.mocked(isLeavingForSessionExpired).mockReturnValue(false);
}

function resetDrafts() {
  sessionStorage.clear();
  useUserStore.setState({ id: 1 });
}

export { leaveForSessionExpired, resetDrafts };
