import { act, renderHook } from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCalendarUrlSync } from '@/hooks/useCalendarUrlSync';
import { useCalendarActions, useCalendarSelectedSchedule } from '@/stores/useCalendarStore';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  usePathname: () => '/club/calendar',
  useSearchParams: jest.fn(),
}));

const replace = jest.fn();

function mockQuery(query: string) {
  jest
    .mocked(useSearchParams)
    .mockReturnValue(new URLSearchParams(query) as unknown as ReturnType<typeof useSearchParams>);
}

function renderUrlSync(query: string) {
  mockQuery(query);
  const view = renderHook(() => {
    const { openScheduleDetail, closeScheduleDetail, reset } = useCalendarActions();
    const selected = useCalendarSelectedSchedule();
    return { selected, ...useCalendarUrlSync(openScheduleDetail, closeScheduleDetail, reset) };
  });
  return {
    ...view,
    changeUrl: (next: string) => {
      mockQuery(next);
      view.rerender();
    },
  };
}

describe('useCalendarUrlSync', () => {
  beforeEach(() => {
    replace.mockClear();
    jest.mocked(useRouter).mockReturnValue({ replace } as unknown as ReturnType<typeof useRouter>);
  });

  it.each(['handleCloseScheduleDetail', 'handleReset'] as const)(
    '%s 뒤 주소가 바뀌기 전에 상세를 다시 열지 않는다',
    (close) => {
      const { result, changeUrl } = renderUrlSync('id=7&type=EVENT');
      expect(result.current.selected?.id).toBe(7);

      act(() => result.current[close]());

      expect(result.current.selected).toBeNull();
      expect(replace).toHaveBeenCalledWith('/club/calendar');

      changeUrl('');
      expect(result.current.selected).toBeNull();
    },
  );

  it('닫은 일정의 링크로 다시 들어오면 상세를 연다', () => {
    const { result, changeUrl } = renderUrlSync('id=7&type=EVENT');
    act(() => result.current.handleCloseScheduleDetail());
    changeUrl('');

    changeUrl('id=7&type=EVENT');

    expect(result.current.selected?.id).toBe(7);
  });
});
