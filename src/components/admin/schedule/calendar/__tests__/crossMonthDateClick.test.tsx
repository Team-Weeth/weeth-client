import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CalendarGrid } from '@/components/admin/schedule/calendar/CalendarGrid';
import { CalendarMini } from '@/components/admin/schedule/calendar/CalendarMini';

const INITIAL = { year: 2026, month: 12, selectedDate: null as string | null };

function GridHarness() {
  const [view, setView] = useState(INITIAL);
  return (
    <CalendarGrid
      {...view}
      onSelectDate={(selectedDate) => setView((prev) => ({ ...prev, selectedDate }))}
      onCrossMonthDateClick={(selectedDate, year, month) => setView({ year, month, selectedDate })}
    />
  );
}

function MiniHarness() {
  const [view, setView] = useState(INITIAL);
  return (
    <CalendarMini
      {...view}
      onPrevMonth={jest.fn()}
      onNextMonth={jest.fn()}
      onToggleDate={(selectedDate) => setView((prev) => ({ ...prev, selectedDate }))}
      onCrossMonthDateClick={(selectedDate, year, month) => setView({ year, month, selectedDate })}
    />
  );
}

const FAKE_TIMERS_KEEP_REAL = [
  'nextTick',
  'queueMicrotask',
  'setImmediate',
  'clearImmediate',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'performance',
] as const;

describe('앞뒤 달 날짜 선택', () => {
  beforeEach(() => {
    // 달력이 오늘 날짜를 따로 표시하므로 실행일과 겹치지 않게 날짜만 고정
    jest.useFakeTimers({
      now: new Date('2026-12-15T03:00:00Z'),
      doNotFake: [...FAKE_TIMERS_KEEP_REAL],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  beforeAll(() => {
    global.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  it.each([
    ['큰 달력', '2026-11-30', GridHarness, '2026-11-01'],
    ['큰 달력', '2027-01-02', GridHarness, '2027-01-31'],
    ['작은 달력', '2026-11-30', MiniHarness, '2026-11-01'],
    ['작은 달력', '2027-01-02', MiniHarness, '2027-01-31'],
  ])(
    '%s에서 %s를 누르면 해당 월로 이동해 선택 상태로 표시한다',
    async (_, date, Harness, onlyInMonth) => {
      render(<Harness />);
      expect(screen.queryByRole('button', { name: onlyInMonth })).not.toBeInTheDocument();

      await userEvent.setup().click(screen.getByRole('button', { name: date }));

      expect(screen.getByRole('button', { name: onlyInMonth })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: date })).toHaveAttribute('aria-pressed', 'true');
    },
  );
});
