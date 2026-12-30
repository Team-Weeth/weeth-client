import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import type { MonthGridProps } from '@/components/calendar/MonthGrid';
import type { ScheduleDetail } from '@/types/calendar';

// end를 생략하면 시작일과 같은 날 끝나는 일정으로 생성 — 그리드가 시작일~종료일 전체에 일정을 표시하기 때문
function createSchedule(overrides: Partial<ScheduleDetail> = {}): ScheduleDetail {
  const start = overrides.start ?? '2026-06-10T10:00:00';
  return {
    id: 1,
    title: '일정',
    type: 'EVENT',
    start,
    end: `${start.slice(0, 10)}T23:00:00`,
    ...overrides,
  };
}

function renderGrid(props: Partial<MonthGridProps> = {}) {
  const onDateClick = jest.fn();
  render(
    <MonthGrid year={2026} month={6} selectedDate={null} onDateClick={onDateClick} {...props} />,
  );
  return { onDateClick, user: userEvent.setup({ advanceTimers: jest.advanceTimersByTime }) };
}

describe('MonthGrid', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 5, 15, 9, 0)); // 2026-06-15
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('6주(42칸) 날짜 버튼을 렌더링한다', () => {
    renderGrid();

    expect(screen.getAllByRole('button')).toHaveLength(42);
  });

  it('이번 달 날짜만 선택할 수 있고 앞뒤 달 날짜는 비활성화한다', () => {
    renderGrid();

    expect(screen.getByRole('button', { name: '2026-06-01' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '2026-06-30' })).toBeEnabled();
    // 2026년 6월 1일은 월요일이라 첫 칸(일요일)은 5월 31일이다.
    expect(screen.getByRole('button', { name: '2026-05-31' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '2026-07-01' })).toBeDisabled();
  });

  it.each([
    ['2026-05-31', 2026, 5],
    ['2026-07-01', 2026, 7],
  ])('앞뒤 달 날짜 %s를 누르면 해당 연·월을 함께 넘긴다', async (dateStr, year, month) => {
    const onCrossMonthDateClick = jest.fn();
    const { user, onDateClick } = renderGrid({ onCrossMonthDateClick });

    await user.click(screen.getByRole('button', { name: dateStr }));

    expect(onCrossMonthDateClick).toHaveBeenCalledWith(dateStr, year, month);
    expect(onDateClick).not.toHaveBeenCalled();
  });

  it('오늘 날짜에 (오늘) 라벨을 붙인다', () => {
    renderGrid();

    expect(screen.getByRole('button', { name: '2026-06-15 (오늘)' })).toBeInTheDocument();
  });

  it('선택한 날짜만 aria-pressed=true다', () => {
    renderGrid({ selectedDate: '2026-06-20' });

    expect(screen.getByRole('button', { name: '2026-06-20' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '2026-06-21' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('이번 달 날짜를 누르면 onDateClick에 날짜 문자열을 넘긴다', async () => {
    const { user, onDateClick } = renderGrid();

    await user.click(screen.getByRole('button', { name: '2026-06-10' }));

    expect(onDateClick).toHaveBeenCalledWith('2026-06-10');
  });

  it('다른 달 날짜를 눌러도 onDateClick을 호출하지 않는다', async () => {
    const { user, onDateClick } = renderGrid();

    await user.click(screen.getByRole('button', { name: '2026-07-01' }));

    expect(onDateClick).not.toHaveBeenCalled();
  });

  it('일정이 있는 날짜의 접근성 라벨에 일정 유형을 담는다', () => {
    renderGrid({
      schedules: [
        createSchedule({ id: 1, type: 'SESSION', start: '2026-06-10T19:00:00' }),
        createSchedule({ id: 2, type: 'EVENT', start: '2026-06-10T10:00:00' }),
        createSchedule({ id: 3, type: 'EVENT', start: '2026-06-12T10:00:00' }),
        // 다른 달 일정은 표시하지 않는다
        createSchedule({ id: 4, type: 'EVENT', start: '2026-07-01T10:00:00' }),
      ],
    });

    expect(screen.getByRole('button', { name: '2026-06-10, 세션·일반 일정 있음' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '2026-06-12, 일반 일정 있음' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '2026-06-11' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '2026-07-01' })).toBeDisabled();
  });

  const JUNE_10_SCHEDULES = [
    createSchedule({ id: 1, type: 'SESSION' }),
    createSchedule({ id: 2, type: 'SESSION' }),
    createSchedule({ id: 3, type: 'EVENT' }),
  ];

  it('기본은 일정이 여러 개여도 유형별로 점을 하나씩 표시한다', () => {
    renderGrid({ schedules: JUNE_10_SCHEDULES });

    const day = screen.getByRole('button', { name: '2026-06-10, 세션·일반 일정 있음' });
    expect(within(day).getAllByTestId('schedule-dot')).toHaveLength(2);
  });

  it('showDotPerSchedule이면 일정 개수만큼 점을 표시한다', () => {
    renderGrid({ schedules: JUNE_10_SCHEDULES, showDotPerSchedule: true });

    const day = screen.getByRole('button', { name: '2026-06-10, 세션 2개·일반 일정 1개 있음' });
    expect(within(day).getAllByTestId('schedule-dot')).toHaveLength(3);
  });

  it.each([
    [5, 5],
    [6, 5],
    [15, 5],
  ])('showDotPerSchedule이어도 일정 %i개의 점은 %i개만 표시한다', (count, dotCount) => {
    renderGrid({
      schedules: Array.from({ length: count }, (_, i) => createSchedule({ id: i + 1 })),
      showDotPerSchedule: true,
    });

    const day = screen.getByRole('button', { name: `2026-06-10, 일반 일정 ${count}개 있음` });
    expect(within(day).getAllByTestId('schedule-dot')).toHaveLength(dotCount);
  });

  it('showDotPerSchedule이면 기간 일정을 해당하는 날짜마다 센다', () => {
    renderGrid({
      schedules: [createSchedule({ end: '2026-06-12T12:00:00' })],
      showDotPerSchedule: true,
    });

    ['2026-06-10', '2026-06-11', '2026-06-12'].forEach((date) => {
      expect(screen.getByRole('button', { name: `${date}, 일반 일정 1개 있음` })).toBeEnabled();
    });
    expect(screen.getByRole('button', { name: '2026-06-13' })).toBeEnabled();
  });

  it('1월이면 이전 칸을 전년도 12월 날짜로 채운다', () => {
    renderGrid({ year: 2026, month: 1 });

    // 2026년 1월 1일은 목요일이라 앞 4칸이 2025년 12월이다.
    expect(screen.getByRole('button', { name: '2025-12-28' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '2026-01-01' })).toBeEnabled();
  });
});
