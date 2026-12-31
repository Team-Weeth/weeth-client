import { renderHook } from '@testing-library/react';

import { useHasChanged } from '@/hooks/useHasChanged';

describe('useHasChanged', () => {
  it('첫 렌더와 같은 값이면 false다', () => {
    const { result, rerender } = renderHook(({ value }) => useHasChanged(value), {
      initialProps: { value: '2026-12' },
    });
    rerender({ value: '2026-12' });

    expect(result.current).toBe(false);
  });

  it('값이 한 번 바뀌면 처음 값으로 돌아와도 true를 유지한다', () => {
    const { result, rerender } = renderHook(({ value }) => useHasChanged(value), {
      initialProps: { value: '2026-12' },
    });

    rerender({ value: '2027-1' });
    expect(result.current).toBe(true);

    rerender({ value: '2026-12' });
    expect(result.current).toBe(true);
  });
});
