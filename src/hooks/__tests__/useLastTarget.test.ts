import { renderHook } from '@testing-library/react';

import { useLastTarget } from '@/hooks/useLastTarget';

interface Props {
  target: { id: number } | null;
}

describe('useLastTarget', () => {
  it('대상이 null이 되어도 마지막 대상을 유지한다', () => {
    const first = { id: 1 };
    const second = { id: 2 };
    const { result, rerender } = renderHook(({ target }: Props) => useLastTarget(target), {
      initialProps: { target: null } as Props,
    });
    expect(result.current).toBeNull();

    rerender({ target: first });
    expect(result.current).toBe(first);

    rerender({ target: null });
    expect(result.current).toBe(first);

    rerender({ target: second });
    expect(result.current).toBe(second);
  });
});
