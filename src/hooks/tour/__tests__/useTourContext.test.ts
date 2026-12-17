import { renderHook } from '@testing-library/react';

import { useTourContext } from '@/hooks/tour/useTourContext';
import { useTourStore } from '@/stores/useTourStore';

beforeEach(() => {
  useTourStore.setState({ contexts: [] });
});

describe('useTourContext', () => {
  it('active가 true인 동안 컨텍스트를 등록한다', () => {
    renderHook(() => useTourContext('session-create-modal', true));
    expect(useTourStore.getState().contexts).toEqual(['session-create-modal']);
  });

  it('active가 false면 등록하지 않는다', () => {
    renderHook(() => useTourContext('session-create-modal', false));
    expect(useTourStore.getState().contexts).toEqual([]);
  });

  it('active가 false로 바뀌면 해제한다', () => {
    const { rerender } = renderHook(
      ({ active }) => useTourContext('session-create-modal', active),
      { initialProps: { active: true } },
    );
    rerender({ active: false });
    expect(useTourStore.getState().contexts).toEqual([]);
  });

  it('언마운트되면 해제한다', () => {
    const { unmount } = renderHook(() => useTourContext('session-create-modal', true));
    unmount();
    expect(useTourStore.getState().contexts).toEqual([]);
  });
});
