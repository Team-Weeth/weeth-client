import { act, renderHook } from '@testing-library/react';
import { useVisibleViewportCenter } from '@/hooks/useVisibleViewportCenter';

function mockVisualViewport(offsetTop: number, height: number) {
  const viewport = Object.assign(new EventTarget(), { offsetTop, height });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  return viewport;
}

describe('useVisibleViewportCenter', () => {
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
  });

  it('visualViewport가 없으면 원래 CSS 위치를 쓰도록 undefined를 돌려준다', () => {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
    const { result } = renderHook(() => useVisibleViewportCenter());

    expect(result.current).toBeUndefined();
  });

  it('보이는 영역 가운데에 두고, 키보드가 올라와 영역이 줄면 따라 옮긴다', () => {
    const viewport = mockVisualViewport(0, 844);
    const { result } = renderHook(() => useVisibleViewportCenter(32));
    expect(result.current).toEqual({ top: 422, maxHeight: 812 });

    act(() => {
      Object.assign(viewport, { height: 420 });
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toEqual({ top: 210, maxHeight: 388 });
  });
});
