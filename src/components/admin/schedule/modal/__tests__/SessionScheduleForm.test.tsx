import { render, screen } from '@testing-library/react';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
import { RECURRENCE_PERIOD_MESSAGE } from '@/constants/admin/schedule.constants';
import type { SessionRecurrenceType } from '@/types/admin/session';

jest.mock('@/hooks/queries/useCardinalsQuery', () => ({ useCardinals: () => ({ data: [] }) }));

function renderForm(startDate: string, recurrenceType: SessionRecurrenceType, endDate = startDate) {
  render(
    <SessionScheduleForm
      form={{
        title: '정기 모임',
        startDate,
        startTime: '19:00',
        endDate,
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

describe('SessionScheduleForm 반복 기간 오류', () => {
  it.each<[string, SessionRecurrenceType, boolean]>([
    ['2027-12-02', 'WEEKLY', true],
    ['2027-12-01', 'WEEKLY', false],
    ['2027-12-02', 'NONE', false],
  ])('종료일 %s, 반복 %s이면 오류 표시 여부는 %s', (endDate, recurrenceType, shown) => {
    renderForm('2026-12-01', recurrenceType, endDate);
    expect(screen.queryAllByText(RECURRENCE_PERIOD_MESSAGE)).toHaveLength(shown ? 1 : 0);
  });
});

describe('SessionScheduleForm 생성 개수', () => {
  it('반복 종료 아래에 생성될 세션 수를 표시한다', () => {
    renderForm('2027-06-01', 'WEEKLY');
    expect(screen.getByText('총 5개의 세션이 생성돼요.')).toBeInTheDocument();
  });

  it.each<[string, SessionRecurrenceType, string]>([
    ['반복하지 않으면', 'NONE', '2027-06-01'],
    ['종료 일자가 1년을 넘으면', 'WEEKLY', '2028-06-02'],
  ])('%s 표시하지 않는다', (_, recurrenceType, endDate) => {
    renderForm('2027-06-01', recurrenceType, endDate);
    expect(screen.queryByText(/개의 세션이 생성돼요/)).not.toBeInTheDocument();
  });
});
