import { render, screen } from '@testing-library/react';
import { SessionScheduleForm } from '@/components/admin/schedule/modal/SessionScheduleForm';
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
    ['2026-12-08', 'WEEKLY', true],
    ['2026-12-07', 'WEEKLY', false],
    ['2026-12-08', 'NONE', false],
  ])('종료일 %s, 반복 %s이면 오류 표시 여부는 %s', (endDate, recurrenceType, shown) => {
    renderForm('2026-12-01', recurrenceType, endDate);
    expect(
      screen.queryAllByText('매주 반복하려면 시작부터 종료까지 7일보다 짧아야 합니다.'),
    ).toHaveLength(shown ? 1 : 0);
  });
});

describe('SessionScheduleForm 생성 개수', () => {
  it('반복 종료 아래에 생성될 세션 수를 표시한다', () => {
    renderForm('2027-06-01', 'WEEKLY');
    expect(screen.getByText('총 5개의 세션이 생성돼요.')).toBeInTheDocument();
  });

  it.each<[string, SessionRecurrenceType, string]>([
    ['반복하지 않으면', 'NONE', '2027-06-01'],
    ['기간이 반복 주기 이상이면', 'WEEKLY', '2027-06-08'],
  ])('%s 표시하지 않는다', (_, recurrenceType, endDate) => {
    renderForm('2027-06-01', recurrenceType, endDate);
    expect(screen.queryByText(/개의 세션이 생성돼요/)).not.toBeInTheDocument();
  });
});
