import { useEffect, useState } from 'react';

import { isLeavingForSessionExpired } from '@/lib/auth/sessionExpired';
import { clearDraft, getDraftKey, readDraft, saveDraft } from '@/lib/draft/sessionDraft';
import { notifyDraftRestored } from '@/lib/draft/notifyDraftRestored';

interface UseFormDraftOptions<T> {
  /** 폼 이름. 수정 폼은 다른 대상과 섞이지 않도록 대상 id 포함 */
  form: string;
  /** 보존할 입력값. 바뀐 내용이 없으면 `null` */
  value: T | null;
  onRestore: (draft: T) => void;
  /** 폼이 열려 있고 서버 초기값까지 채워진 상태 여부 */
  enabled?: boolean;
  /** 여러 화면에 걸쳐 떠 있는 폼의 보존 범위. 생략 시 현재 경로 */
  scope?: string;
}

/**
 * 로그인 만료로 화면을 벗어나도 입력 중이던 폼 값을 복원하는 훅
 * - 폼을 닫거나 화면을 떠나면 삭제. 만료 이동은 페이지 전체 이동이라 정리 함수가 실행되지 않아 유지
 * - 서버 값으로 폼을 초기화하는 effect보다 뒤에 선언해야 복원 값 유지
 */
function useFormDraft<T>({
  form,
  value,
  onRestore,
  enabled = true,
  scope,
}: UseFormDraftOptions<T>) {
  // 복원을 마쳐 저장해도 되는 보존 키
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const serialized = value === null ? null : JSON.stringify(value);

  // 계정 확인에 필요한 userId는 UserHydrator의 layout effect에서 채워지므로 passive effect에서 복원
  useEffect(() => {
    if (!enabled) return;
    const key = getDraftKey(`form:${form}`, scope);
    const draft = readDraft<T>(key);
    if (draft !== null) {
      onRestore(draft);
      notifyDraftRestored();
    }
    setReadyKey(key);

    return () => {
      setReadyKey(null);
      if (!isLeavingForSessionExpired()) clearDraft(key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 폼이 열릴 때 1회만 복원
  }, [enabled, form, scope]);

  useEffect(() => {
    // 닫히면서 폼 이름·값이 함께 바뀌는 렌더에서, 방금 삭제한 보존본을 다시 저장하지 않도록 키까지 비교
    if (!enabled || readyKey === null || readyKey !== getDraftKey(`form:${form}`, scope)) return;
    // 만료로 떠나는 중에 끝난 요청이 폼을 비워도 보존본 유지
    if (isLeavingForSessionExpired()) return;
    if (serialized === null) clearDraft(readyKey);
    else saveDraft(readyKey, JSON.parse(serialized));
  }, [enabled, readyKey, serialized, form, scope]);
}

export { useFormDraft, type UseFormDraftOptions };
