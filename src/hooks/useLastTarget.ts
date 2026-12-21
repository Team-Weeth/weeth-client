import { useState } from 'react';

/**
 * 대상이 null이 되어도 마지막 대상을 유지해 반환.
 * 모달을 `open={target !== null}`로 닫는 동안 내용이 남아 있어야 닫힘 애니메이션이 보임
 */
function useLastTarget<T>(target: T | null): T | null {
  const [lastTarget, setLastTarget] = useState(target);

  if (target !== null && target !== lastTarget) {
    setLastTarget(target);
    return target;
  }
  return lastTarget;
}

export { useLastTarget };
