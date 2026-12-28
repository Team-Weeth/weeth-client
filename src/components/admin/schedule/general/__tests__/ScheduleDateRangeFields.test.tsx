import { render, screen } from '@testing-library/react';
import { ScheduleDateRangeFields } from '@/components/admin/schedule/general/ScheduleDateRangeFields';
import { createEmptyScheduleForm } from '@/utils/admin/scheduleFormUtils';

const form = {
  ...createEmptyScheduleForm(),
  startDate: '2026-06-04',
  startTime: '19:00',
  endDate: '2026-06-04',
  endTime: '21:00',
};

describe('ScheduleDateRangeFields', () => {
  it.each([
    [
      '순서 오류',
      { ...form, endTime: '18:00' },
      undefined,
      '종료 일시는 시작 일시보다 이후여야 합니다.',
    ],
    ['추가 오류', form, '반복 기간 오류', '반복 기간 오류'],
  ])('%s를 날짜·시간 버튼 4개의 설명으로 연결한다', (_, value, errorMessage, expected) => {
    render(
      <ScheduleDateRangeFields form={value} onFormChange={jest.fn()} errorMessage={errorMessage} />,
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    for (const button of buttons) expect(button).toHaveAccessibleDescription(expected);
  });

  it('오류가 없으면 설명을 연결하지 않는다', () => {
    render(<ScheduleDateRangeFields form={form} onFormChange={jest.fn()} />);

    for (const button of screen.getAllByRole('button')) {
      expect(button).not.toHaveAttribute('aria-describedby');
    }
  });
});
