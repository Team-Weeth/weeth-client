import { renderHook, act } from '@testing-library/react';
import { useJustifiedLayout } from '@/hooks/board/useJustifiedLayout';
import { IMAGE_GROUP_GAP } from '@/utils/board/imageGroupUtils';
import type { GroupImage } from '@/components/board/Editor/extensions/ImageGroup/ImageGroup';

function makeImage(src: string): GroupImage {
  return { src, alt: null, width: null, uploadId: null, uploading: false };
}

function makeContainerRef(width: number) {
  const el = document.createElement('div');
  jest.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    width,
    height: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: 0,
    x: 0,
    y: 0,
    toJSON: jest.fn(),
  });
  return { current: el };
}

// JSDOM은 ResizeObserver를 구현하지 않으므로 모킹
let resizeObserverCallback: ResizeObserverCallback | null = null;
const mockObserve = jest.fn();
const mockDisconnect = jest.fn();

beforeEach(() => {
  resizeObserverCallback = null;
  mockObserve.mockClear();
  mockDisconnect.mockClear();

  global.ResizeObserver = jest.fn().mockImplementation((cb: ResizeObserverCallback) => {
    resizeObserverCallback = cb;
    return { observe: mockObserve, disconnect: mockDisconnect };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function triggerResize(width: number) {
  resizeObserverCallback?.(
    [{ contentRect: { width } } as ResizeObserverEntry],
    {} as ResizeObserver,
  );
}

function makeSyntheticLoadEvent(naturalWidth: number, naturalHeight: number) {
  const img = document.createElement('img');
  Object.defineProperty(img, 'naturalWidth', { value: naturalWidth });
  Object.defineProperty(img, 'naturalHeight', { value: naturalHeight });
  return { currentTarget: img } as never;
}

describe('useJustifiedLayout', () => {
  describe('초기 상태', () => {
    it('targetH와 cellWidths가 null로 초기화된다', () => {
      const images = [makeImage('a.png')];
      const containerRef = makeContainerRef(400);

      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      expect(result.current.targetH).toBeNull();
      expect(result.current.cellWidths).toBeNull();
    });
  });

  describe('handleImageDimLoad', () => {
    it('모든 이미지 치수가 로드되고 컨테이너 너비가 확정되면 justified 레이아웃을 계산한다', () => {
      const images = [makeImage('a.png'), makeImage('b.png')];
      const containerWidth = 800;
      const containerRef = makeContainerRef(containerWidth);

      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      // 컨테이너 너비 확정 (ResizeObserver 트리거)
      act(() => {
        triggerResize(containerWidth);
      });

      // 두 이미지 모두 100×100 (비율 1:1)
      act(() => {
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(100, 100));
        result.current.handleImageDimLoad('b.png', makeSyntheticLoadEvent(100, 100));
      });

      const overhead = IMAGE_GROUP_GAP;
      const aspectSum = 1 + 1; // 각 100/100
      const expectedTargetH = (containerWidth - overhead) / aspectSum;

      expect(result.current.targetH).toBeCloseTo(expectedTargetH);
      expect(result.current.cellWidths).toHaveLength(2);
    });

    it('비율이 다른 이미지는 높이가 같고, 너비와 간격의 합이 컨테이너 너비와 같다', () => {
      const images = [makeImage('a.png'), makeImage('b.png')];
      const containerRef = makeContainerRef(608);
      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      act(() => {
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(200, 100));
        result.current.handleImageDimLoad('b.png', makeSyntheticLoadEvent(100, 100));
      });

      expect(result.current.targetH).toBeCloseTo(200);
      expect(result.current.cellWidths![0]).toBeCloseTo(400);
      expect(result.current.cellWidths![1]).toBeCloseTo(200);
    });

    it('이미 로드된 src의 치수를 중복 등록해도 덮어쓰지 않는다', () => {
      const images = [makeImage('a.png')];
      const containerRef = makeContainerRef(400);

      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      act(() => {
        triggerResize(400);
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(100, 100));
        // 같은 src에 다른 치수로 재호출
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(200, 200));
      });

      // 두 번째 호출은 무시되어야 함; 100×100 기준으로 계산
      expect(result.current.targetH).toBeCloseTo(400);
    });

    it('naturalWidth나 naturalHeight가 0이면 치수를 등록하지 않는다', () => {
      const images = [makeImage('a.png')];
      const containerRef = makeContainerRef(400);

      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      act(() => {
        triggerResize(400);
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(0, 100));
      });

      // 치수 미확정 → cellWidths는 null
      expect(result.current.cellWidths).toBeNull();
    });
  });

  describe('컨테이너 너비 미확정 시', () => {
    it('ResizeObserver가 트리거되지 않으면 targetH가 null이다', () => {
      const images = [makeImage('a.png')];
      const containerRef = makeContainerRef(0);

      const { result } = renderHook(() => useJustifiedLayout(images, containerRef));

      act(() => {
        result.current.handleImageDimLoad('a.png', makeSyntheticLoadEvent(100, 100));
      });

      expect(result.current.targetH).toBeNull();
    });
  });

  describe('언마운트 정리', () => {
    it('언마운트 시 ResizeObserver.disconnect를 호출한다', () => {
      const images = [makeImage('a.png')];
      const containerRef = makeContainerRef(400);

      const { unmount } = renderHook(() => useJustifiedLayout(images, containerRef));

      unmount();

      expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });
  });
});
