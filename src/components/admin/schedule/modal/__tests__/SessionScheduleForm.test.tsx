import { render, screen } from '@testing-library/react';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
import type { SessionRecurrenceType } from '@/types/admin/session';

function renderForm(startDate: string, recurrenceType: SessionRecurrenceType) {
  render(
    <SessionScheduleForm
      form={{
        title: '정기 모임',
        startDate,
        startTime: '19:00',
        endDate: startDate,
        endTime: '21:00',
        location: '',
        content: '',
      }}
      onFormChange={jest.fn()}
      session={{ selectedCardinalId: null, recurrenceType, recurrenceEndDate: '2027-06-30' }}
      onSessionChange={jest.fn()}
      isRecurrenceEndValid
      cardinals={[]}
      selectedCardinal={null}
    />,
  );
}

describe('SessionScheduleForm 매월 반복 안내', () => {
  it.each([29, 30, 31])('%i일에 시작하면 없는 달은 마지막 날에 생성된다고 안내한다', (day) => {
    renderForm(`2026-12-${day}`, 'MONTHLY');
    expect(
      screen.getByText(`${day}일이 없는 달에는 그 달의 마지막 날에 세션이 생성돼요.`),
    ).toBeInTheDocument();
  });

  it.each<[string, SessionRecurrenceType]>([
    ['2026-12-28', 'MONTHLY'],
    ['2026-12-31', 'WEEKLY'],
    ['2026-12-31', 'NONE'],
  ])('시작일 %s, 반복 %s이면 안내하지 않는다', (startDate, recurrenceType) => {
    renderForm(startDate, recurrenceType);
    expect(screen.queryByText(/마지막 날에 세션이 생성돼요/)).not.toBeInTheDocument();
  });
});
