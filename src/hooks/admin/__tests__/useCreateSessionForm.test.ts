import { act, renderHook } from '@testing-library/react';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';

jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: [{ id: 1, cardinalNumber: 7 }] }),
}));
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useCreateSession: () => ({ mutate: jest.fn(), isPending: false }),
}));

function renderWeeklyForm() {
  const view = renderHook(() => useCreateSessionForm({ onClose: jest.fn() }));
  act(() => view.result.current.updateForm({ title: '정기 모임', endDate: '2027-03-01' }));
  act(() => view.result.current.updateForm({ startDate: '2027-03-01' }));
  act(() => view.result.current.updateSession({ selectedCardinalId: 1, recurrenceType: 'WEEKLY' }));
  return view;
}

describe('useCreateSessionForm 반복 기간', () => {
  it('종료 일자가 시작 일자 1년 뒤면 저장할 수 있다', () => {
    const { result } = renderWeeklyForm();
    act(() => result.current.updateForm({ endDate: '2028-03-01' }));

    expect(result.current.session.recurrenceEndDate).toBe('2028-03-01');
    expect(result.current.isValid).toBe(true);
  });

  it('1년을 넘으면 저장할 수 없고, 반복을 끄면 저장할 수 있다', () => {
    const { result } = renderWeeklyForm();
    act(() => result.current.updateForm({ endDate: '2028-03-02' }));

    expect(result.current.isValid).toBe(false);
    expect(result.current.isRecurrenceEndValid).toBe(true);

    act(() => result.current.updateSession({ recurrenceType: 'NONE' }));
    expect(result.current.isValid).toBe(true);
  });

  it('종료 일자를 다시 줄이면 반복 종료일도 범위 안으로 돌아온다', () => {
    const { result } = renderWeeklyForm();
    act(() => result.current.updateForm({ endDate: '2029-03-01' }));
    act(() => result.current.updateForm({ endDate: '2027-03-01' }));

    expect(result.current.session.recurrenceEndDate).toBe('2028-03-01');
    expect(result.current.isValid).toBe(true);
  });
});
