import { useState } from 'react';

/** 값이 첫 렌더 이후 한 번이라도 바뀌었는지 반환. 첫 렌더에는 등장 애니메이션을 걸지 않기 위한 용도 */
function useHasChanged(value: string): boolean {
  const [initialValue] = useState(value);
  const [hasChanged, setHasChanged] = useState(false);

  if (!hasChanged && value !== initialValue) {
    setHasChanged(true);
    return true;
  }
  return hasChanged;
}

export { useHasChanged };
