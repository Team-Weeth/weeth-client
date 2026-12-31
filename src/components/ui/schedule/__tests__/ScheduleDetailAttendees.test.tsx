import { render, screen } from '@testing-library/react';
import { CalendarMobileScheduleDetailContent } from '@/components/calendar/CalendarMobileScheduleDetailContent';
import { ScheduleDetailContent } from '@/components/ui/schedule/ScheduleDetailContent';
import type { ScheduleDetail } from '@/types/calendar';

function createSchedule(count: number): ScheduleDetail {
  return {
    id: 1,
    title: '정기 세션',
    type: 'SESSION',
    start: '2026-06-01T10:00:00',
    end: '2026-06-01T12:00:00',
    description: '설명',
    attendees: Array.from({ length: count }, (_, i) => ({ name: `멤버${i + 1}` })),
    attendeeCount: count,
  };
}

describe.each([
  ['PC', ScheduleDetailContent],
  ['모바일', CalendarMobileScheduleDetailContent],
])('일정 상세의 참석자 (%s)', (_, Content) => {
  it('0명이면 참석자를 표시하지 않는다', () => {
    render(<Content schedule={createSchedule(0)} onViewAttendees={jest.fn()} />);

    expect(screen.queryByText('참석자')).not.toBeInTheDocument();
  });

  it.each([
    [5, null],
    [6, '+1'],
    [120, '+115'],
  ])('%i명이면 5명까지 사진으로, 나머지는 %s로 표시한다', (count, rest) => {
    render(<Content schedule={createSchedule(count)} onViewAttendees={jest.fn()} />);

    expect(screen.getByRole('button', { name: `참석자 ${count}명 목록 보기` })).toBeInTheDocument();
    if (rest) expect(screen.getByText(rest)).toBeInTheDocument();
    else expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });
});
