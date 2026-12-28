import { useEffect, useState } from 'react';

import { isLeavingForSessionExpired } from '@/lib/auth/sessionExpired';
import { clearDraft, getDraftKey, readDraft, saveDraft } from '@/lib/draft/sessionDraft';

interface UseReopenDraftFormOptions<T> {
  /** 모달을 여닫는 화면의 이름 */
  owner: string;
  /** 지금 열려 있는 모달을 다시 여는 데 필요한 값. 닫혀 있으면 `null` */
  target: T | null;
  /** 모달 안의 폼이 `useFormDraft`에 넘기는 이름 */
  getFormName: (target: T) => string;
  onReopen: (target: T) => void;
}

/** 입력 중이던 모달을 로그인 후 같은 대상으로 다시 여는 훅. 입력값 복원은 모달 안의 `useFormDraft` 담당 */
function useReopenDraftForm<T>({
  owner,
  target,
  getFormName,
  onReopen,
}: UseReopenDraftFormOptions<T>) {
  const [isReady, setIsReady] = useState(false);
  const serialized = target === null ? null : JSON.stringify(target);

  useEffect(() => {
    const key = getDraftKey(`target:${owner}`);
    const saved = readDraft<T>(key);
    // 입력한 내용 없이 열어 둔 모달까지 다시 열지 않도록 폼 보존본이 있을 때만 재열기
    if (saved !== null && readDraft(getDraftKey(`form:${getFormName(saved)}`)) !== null) {
      onReopen(saved);
    }
    setIsReady(true);

    return () => {
      setIsReady(false);
      if (!isLeavingForSessionExpired()) clearDraft(key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 시 1회만 실행
  }, [owner]);

  useEffect(() => {
    if (!isReady || isLeavingForSessionExpired()) return;
    const key = getDraftKey(`target:${owner}`);
    if (serialized === null) clearDraft(key);
    else saveDraft(key, JSON.parse(serialized));
  }, [isReady, serialized, owner]);
}

export { useReopenDraftForm, type UseReopenDraftFormOptions };
