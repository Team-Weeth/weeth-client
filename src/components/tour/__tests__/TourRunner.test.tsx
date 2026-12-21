import { act, render } from '@testing-library/react';
import { EXAMPLE_ADMIN_WARNING_TOUR } from '@/tours/examples/admin-warning.example';
import { TourRunner } from '@/components/tour/TourRunner';
import { mockMatchMedia } from '@/test-utils/browser';
import {
  trackTourCompleted,
  trackTourSkipped,
  trackTourStarted,
  trackTourStepFailed,
  trackTourStepViewed,
} from '@/tours/analytics';

const mockMarkSeen = jest.fn();
const mockFinish = jest.fn();
const mockSaveProgress = jest.fn();
const mockClearProgress = jest.fn();
const mockGetProgress = jest.fn();

jest.mock('@/stores', () => ({
  useTourActions: () => ({
    markSeen: mockMarkSeen,
    finish: mockFinish,
    saveProgress: mockSaveProgress,
    clearProgress: mockClearProgress,
    getProgress: mockGetProgress,
  }),
  useUserId: () => 1,
}));

jest.mock('@/tours/analytics', () => ({
  trackTourStarted: jest.fn(),
  trackTourStepViewed: jest.fn(),
  trackTourCompleted: jest.fn(),
  trackTourSkipped: jest.fn(),
  trackTourStepFailed: jest.fn(),
}));

// jsdom에 레이아웃 엔진이 없어 실제 Joyride는 위치/스포트라이트를 계산할 수 없다 — see .claude/rules/tour.md
jest.mock('react-joyride', () => {
  const actual = jest.requireActual('react-joyride');
  const handlers: Record<string, Array<(data: unknown) => void>> = {};
  const controls = { start: jest.fn() };

  const useJoyride = jest.fn(() => ({
    controls,
    Tour: null,
    state: {},
    step: null,
    failures: [],
    on: (eventType: string, handler: (data: unknown) => void) => {
      (handlers[eventType] ??= []).push(handler);
      return () => {
        handlers[eventType] = (handlers[eventType] ?? []).filter((h) => h !== handler);
      };
    },
  }));

  return { ...actual, useJoyride, __mock: { handlers, controls } };
});

function getMock() {
  return jest.requireMock('react-joyride').__mock as {
    handlers: Record<string, Array<(data: unknown) => void>>;
    controls: { start: jest.Mock };
  };
}

function emit(eventType: string, data: unknown) {
  const { handlers } = getMock();
  act(() => {
    (handlers[eventType] ?? []).forEach((handler) => handler(data));
  });
}

beforeEach(() => {
  mockMatchMedia(false);
  const mock = getMock();
  // 참조를 유지해야 on()이 캡처한 handlers 클로저와 emit()이 같은 객체를 본다.
  Object.keys(mock.handlers).forEach((key) => delete mock.handlers[key]);
  mock.controls.start.mockClear();
  mockMarkSeen.mockClear();
  mockFinish.mockClear();
  mockSaveProgress.mockReset();
  mockClearProgress.mockClear();
  mockGetProgress.mockReset();
  jest.mocked(trackTourStarted).mockClear();
  jest.mocked(trackTourStepViewed).mockClear();
});

describe('TourRunner', () => {
  it('startDelayMs 이후 controls.start를 호출한다', () => {
    jest.useFakeTimers();
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    expect(getMock().controls.start).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(EXAMPLE_ADMIN_WARNING_TOUR.startDelayMs ?? 0);
    });
    expect(getMock().controls.start).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('TOUR_START 이벤트에서 tour_started를 기록한다', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('tour:start', { size: 1 });

    expect(trackTourStarted).toHaveBeenCalledWith(
      expect.objectContaining({ tourId: 'admin-warning', clubId: 'club-1', stepCount: 1 }),
    );
  });

  it('TOOLTIP 이벤트에서 tour_step_viewed를 기록하고, 같은 스텝은 중복 기록하지 않는다', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });
    emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });

    expect(trackTourStepViewed).toHaveBeenCalledTimes(1);
  });

  it('TARGET_NOT_FOUND 이벤트에서 tour_step_failed를 기록한다', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('error:target_not_found', { step: { id: 'type-toggle' } });

    expect(trackTourStepFailed).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: 'type-toggle', reason: 'target_not_found' }),
    );
  });

  it('TOUR_END(FINISHED, action=next)에서 완료를 기록하고 markSeen + finish를 호출한다', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('tour:start', { size: 1 });
    emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });
    emit('tour:end', {
      status: 'finished',
      action: 'next',
      step: { id: 'type-toggle' },
      index: 0,
      origin: null,
    });

    expect(trackTourCompleted).toHaveBeenCalledWith(
      expect.objectContaining({ tourId: 'admin-warning', clubId: 'club-1' }),
    );
    expect(trackTourSkipped).not.toHaveBeenCalled();
    expect(mockMarkSeen).toHaveBeenCalledWith(
      '1:club-1:admin-warning',
      EXAMPLE_ADMIN_WARNING_TOUR.version,
    );
    expect(mockFinish).toHaveBeenCalledTimes(1);
  });

  it('TOUR_END(SKIPPED)에서 스킵을 기록한다', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });
    emit('tour:end', {
      status: 'skipped',
      action: 'skip',
      step: { id: 'type-toggle' },
      index: 0,
      origin: 'button_skip',
    });

    expect(trackTourSkipped).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: 'type-toggle', origin: 'button_skip' }),
    );
    expect(trackTourCompleted).not.toHaveBeenCalled();
    expect(mockFinish).toHaveBeenCalledTimes(1);
  });

  it('TOUR_END(FINISHED, action=close)는 완료가 아니라 스킵으로 기록한다 — 오버레이/ESC 연타로 끝까지 민 경우', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });
    emit('tour:end', {
      status: 'finished',
      action: 'close',
      step: { id: 'type-toggle' },
      index: 1,
      origin: 'keyboard',
    });

    expect(trackTourSkipped).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: 'type-toggle', origin: 'keyboard' }),
    );
    expect(trackTourCompleted).not.toHaveBeenCalled();
  });

  it('어떤 스텝도 노출되지 않았으면(TOOLTIP 없이 종료) markSeen을 호출하지 않는다 — 다음 기회에 재시도', () => {
    render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

    emit('error:target_not_found', { step: { id: 'type-toggle' } });
    emit('tour:end', {
      status: 'finished',
      action: 'next',
      step: { id: 'type-toggle' },
      index: 1,
      origin: null,
    });

    expect(mockMarkSeen).not.toHaveBeenCalled();
    expect(mockFinish).toHaveBeenCalledTimes(1);
  });

  describe('모달 보류 후 재개', () => {
    const savedProgress = { index: 1, startedAt: 1000, viewedStepIds: ['type-toggle'] };

    afterEach(() => {
      jest.useRealTimers();
    });

    it('저장된 진행 상태가 있으면 그 단계부터 시작한다', () => {
      jest.useFakeTimers();
      mockGetProgress.mockReturnValue(savedProgress);
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      act(() => {
        jest.advanceTimersByTime(EXAMPLE_ADMIN_WARNING_TOUR.startDelayMs ?? 0);
      });

      expect(getMock().controls.start).toHaveBeenCalledWith(1);
    });

    it('재개된 TOUR_START에서는 tour_started를 다시 기록하지 않는다', () => {
      mockGetProgress.mockReturnValue(savedProgress);
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      emit('tour:start', { size: 2 });

      expect(trackTourStarted).not.toHaveBeenCalled();
    });

    it('재개 전에 본 단계는 tour_step_viewed를 다시 기록하지 않는다', () => {
      mockGetProgress.mockReturnValue(savedProgress);
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      emit('tour:start', { size: 2 });
      emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });

      expect(trackTourStepViewed).not.toHaveBeenCalled();
    });

    it('첫 TOOLTIP 전에 중단됐다 재개돼도 tour_started는 한 번만 기록한다', () => {
      const progress: Record<string, unknown> = {};
      mockSaveProgress.mockImplementation((key: string, value: unknown) => {
        progress[key] = value;
      });
      mockGetProgress.mockImplementation((key: string) => progress[key]);

      const { unmount } = render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);
      emit('tour:start', { size: 1, index: 0 });
      unmount();
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);
      emit('tour:start', { size: 1, index: 0 });

      expect(trackTourStarted).toHaveBeenCalledTimes(1);
    });

    it('다른 동아리에서 중단된 진행 상태는 쓰지 않는다', () => {
      jest.useFakeTimers();
      mockGetProgress.mockImplementation((key: string) =>
        key === '1:club-2:admin-warning' ? undefined : savedProgress,
      );
      render(<TourRunner clubId="club-2" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      act(() => {
        jest.advanceTimersByTime(EXAMPLE_ADMIN_WARNING_TOUR.startDelayMs ?? 0);
      });
      emit('tour:start', { size: 2, index: 0 });

      expect(getMock().controls.start).toHaveBeenCalledWith(0);
      expect(trackTourStarted).toHaveBeenCalledWith(expect.objectContaining({ clubId: 'club-2' }));
    });

    it('TOOLTIP마다 현재 단계를 진행 상태로 저장한다', () => {
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      emit('tour:start', { size: 1 });
      emit('tooltip', { step: { id: 'type-toggle' }, index: 0 });

      expect(mockSaveProgress).toHaveBeenCalledWith(
        '1:club-1:admin-warning',
        expect.objectContaining({ index: 0, viewedStepIds: ['type-toggle'] }),
      );
    });

    it('TOUR_END에서 진행 상태를 지운다', () => {
      render(<TourRunner clubId="club-1" tour={EXAMPLE_ADMIN_WARNING_TOUR} />);

      emit('tour:end', {
        status: 'finished',
        action: 'next',
        step: { id: 'type-toggle' },
        index: 0,
      });

      expect(mockClearProgress).toHaveBeenCalledWith('1:club-1:admin-warning');
    });
  });
});
