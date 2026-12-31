import { render, screen } from '@testing-library/react';
import { CalendarGrid } from '@/components/calendar/CalendarGrid';
import type { ScheduleDetail } from '@/types/calendar';

function createSchedule(start: string, end: string): ScheduleDetail {
  return { id: 1, type: 'EVENT', title: '워크숍', start, end } as ScheduleDetail;
}

function getFadedColumns() {
  return screen.queryAllByTestId('other-month-fade').map((el) => el.style.gridColumn);
}

// 2026년 6월은 월요일에 시작하므로 첫 주의 일요일(1열)만 5월
describe('CalendarGrid 다른 달 일정 막대', () => {
  it('두 달에 걸친 막대는 다른 달 칸만 연하게 덮는다', () => {
    render(
      <CalendarGrid
        year={2026}
        month={6}
        schedules={[createSchedule('2026-05-31T10:00:00', '2026-06-02T12:00:00')]}
      />,
    );

    expect(screen.getByText('워크숍')).toBeInTheDocument();
    expect(getFadedColumns()).toEqual(['1']);
  });

  it('이번 달 일정은 덮지 않는다', () => {
    render(
      <CalendarGrid
        year={2026}
        month={6}
        schedules={[createSchedule('2026-06-02T10:00:00', '2026-06-03T12:00:00')]}
      />,
    );

    expect(screen.getByText('워크숍')).toBeInTheDocument();
    expect(getFadedColumns()).toEqual([]);
  });
});
