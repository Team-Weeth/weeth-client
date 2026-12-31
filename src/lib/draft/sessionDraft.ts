import { useUserStore } from '@/stores/useUserStore';

type DraftKind = 'post' | 'comment' | `form:${string}` | `target:${string}`;

interface StoredDraft<T> {
  userId: number;
  data: T;
}

/** 화면 경로별로 분리한 보존 키. 여러 화면에 걸쳐 떠 있는 폼은 `scope`로 경로 대체 */
function getDraftKey(kind: DraftKind, scope = window.location.pathname): string {
  return `weeth-draft:${kind}:${scope}`;
}

// 마지막 저장에 실패한 보존 키
const failedKeys = new Set<string>();

/** 저장소 차단·용량 초과로 보존하지 못한 입력값이 있는지 여부 */
function hasUnsavedDraft(): boolean {
  return failedKeys.size > 0;
}

/** 현재 탭에 입력값 보존. 로그아웃 시 `useLogout`이 sessionStorage와 함께 삭제 */
function saveDraft<T>(key: string, data: T) {
  failedKeys.add(key);
  const userId = useUserStore.getState().id;
  if (userId === null) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ userId, data } satisfies StoredDraft<T>));
    failedKeys.delete(key);
  } catch {
    // 용량 초과·저장소 차단 시에도 작성은 계속 가능해야 하므로 무시
  }
}

function clearDraft(key: string) {
  failedKeys.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 저장소 차단 환경에서는 보존본 자체가 없으므로 무시
  }
}

/** 같은 계정이 남긴 입력값 조회. 다른 계정의 보존본은 삭제 후 `null` */
function readDraft<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredDraft<T>;
    if (stored.userId === useUserStore.getState().id) return stored.data;
  } catch {
    // 깨진 값은 아래에서 삭제
  }
  clearDraft(key);
  return null;
}

export { clearDraft, getDraftKey, hasUnsavedDraft, readDraft, saveDraft };
