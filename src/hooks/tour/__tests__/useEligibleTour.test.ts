import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { useEligibleTour } from '@/hooks/tour/useEligibleTour';
import { DEFAULT_CLUB_FEATURES } from '@/flags/club-features/definitions';
import { useTourStore } from '@/stores/useTourStore';
import { useUserStore } from '@/stores/useUserStore';
import { useIsTablet } from '@/hooks/useIsTablet';

import type { TourDefinition } from '@/tours/types';

const FIXTURE_TOUR: TourDefinition<'fixture-tour'> = {
  id: 'fixture-tour',
  version: 1,
  scope: 'main',
  priority: 1,
  match: () => true,
  steps: [{ id: 'step-1', target: '[data-tour="fixture-tour.step-1"]', content: '본문' }],
};

// jest.mock 팩토리는 `mock` 접두사 변수만 참조 가능
let mockRegisteredTours: TourDefinition[] = [FIXTURE_TOUR];

jest.mock('@/tours/registry', () => ({
  ...jest.requireActual('@/tours/registry'),
  listRegisteredTours: () => mockRegisteredTours,
}));

jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: jest.fn() }));

function renderEligibleTour() {
  return renderHook(() =>
    useEligibleTour({ clubId: 'club-1', scope: 'main', features: DEFAULT_CLUB_FEATURES }),
  );
}

beforeEach(() => {
  useTourStore.setState({
    completed: {},
    activeTourId: null,
    suppressors: [],
    contexts: [],
    openModals: [],
    progress: {},
    hasHydrated: true,
  });
  useUserStore.setState({ id: 1, name: null, profileImageUrl: null, role: 'ADMIN' });
  (usePathname as jest.Mock).mockReturnValue('/club-1/home');
  (useIsTablet as jest.Mock).mockReturnValue(true);
  mockRegisteredTours = [FIXTURE_TOUR];
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useEligibleTour', () => {
  it('hasHydrated가 false면 투어를 반환하지 않는다', () => {
    useTourStore.setState({ hasHydrated: false });

    const { result } = renderEligibleTour();

    expect(result.current).toBeNull();
    expect(useTourStore.getState().activeTourId).toBeNull();
  });

  it('자격을 갖추면 락을 획득하고 투어를 반환한다', () => {
    const { result } = renderEligibleTour();

    expect(result.current?.id).toBe('fixture-tour');
    expect(useTourStore.getState().activeTourId).toBe('fixture-tour');
  });

  it.each([
    ['종료일 당일 23:59(KST)', '2027-02-01T14:59:00Z', 'fixture-tour'],
    ['종료일 다음 날 0시(KST)', '2027-02-01T15:00:00Z', undefined],
  ])('%s의 노출 여부를 KST로 판정한다', (_, now, expectedId) => {
    jest.useFakeTimers({ now: new Date(now) });
    mockRegisteredTours = [{ ...FIXTURE_TOUR, expiresAt: '2027-02-01' }];

    const { result } = renderEligibleTour();

    expect(result.current?.id).toBe(expectedId);
  });

  it('뷰포트 696px 미만이면 minViewport가 tablet인 투어의 락을 획득하지 않는다', () => {
    (useIsTablet as jest.Mock).mockReturnValue(false);
    mockRegisteredTours = [{ ...FIXTURE_TOUR, minViewport: 'tablet' }];

    const { result } = renderEligibleTour();

    expect(result.current).toBeNull();
    expect(useTourStore.getState().activeTourId).toBeNull();
  });

  it('억제자가 있으면 처음부터 락을 획득하지 않는다', () => {
    useTourStore.setState({ suppressors: ['modal'] });

    const { result } = renderEligibleTour();

    expect(result.current).toBeNull();
    expect(useTourStore.getState().activeTourId).toBeNull();
  });

  it('진행 중에 억제자가 새로 생기면 더 이상 반환하지 않고 락도 해제한다', () => {
    const { result, rerender } = renderEligibleTour();
    expect(result.current?.id).toBe('fixture-tour');

    act(() => {
      useTourStore.getState().suppress('home-tutorial');
    });
    rerender();

    expect(result.current).toBeNull();
    expect(useTourStore.getState().activeTourId).toBeNull();
  });

  it('진행 중에 모달이 열리면 페이지 투어 락을 해제하고, 닫히면 다시 획득한다', () => {
    const { result, rerender } = renderEligibleTour();
    expect(result.current?.id).toBe('fixture-tour');

    act(() => {
      useTourStore.getState().holdForModal('dialog-1');
    });
    rerender();

    expect(result.current).toBeNull();
    expect(useTourStore.getState().activeTourId).toBeNull();

    act(() => {
      useTourStore.getState().releaseModalHold('dialog-1');
    });
    rerender();

    expect(result.current?.id).toBe('fixture-tour');
    expect(useTourStore.getState().activeTourId).toBe('fixture-tour');
  });

  it('언마운트되면 TOUR_END 없이도 락을 해제한다 — 아니면 다른 투어가 영원히 막힌다', () => {
    const { unmount } = renderEligibleTour();
    expect(useTourStore.getState().activeTourId).toBe('fixture-tour');

    unmount();

    expect(useTourStore.getState().activeTourId).toBeNull();
  });

  it('Strict Mode의 mount→cleanup→remount 재생 후에도 락이 정확히 한 번만 유지된다', () => {
    // activeTourId를 acquire effect의 의존성에 넣으면, requestStart가 만든 바로 그 변화 때문에
    // effect가 즉시 재실행되어 cleanup(release)이 등록되자마자 버려진다 — Strict Mode가 그 틈을 드러낸다.
    const { result } = renderHook(
      () => useEligibleTour({ clubId: 'club-1', scope: 'main', features: DEFAULT_CLUB_FEATURES }),
      { wrapper: StrictMode },
    );

    expect(useTourStore.getState().activeTourId).toBe('fixture-tour');
    expect(result.current?.id).toBe('fixture-tour');
  });
});
