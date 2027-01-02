import { act, renderHook } from '@testing-library/react';
import { useCreateSessionForm } from '@/hooks/admin/useCreateSessionForm';

const mockMutate = jest.fn();

jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: [{ id: 1, cardinalNumber: 7 }] }),
}));
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useCreateSession: () => ({ mutate: mockMutate, isPending: false }),
}));

function renderWeeklyForm() {
  const view = renderHook(() => useCreateSessionForm({ onClose: jest.fn() }));
  act(() => view.result.current.updateForm({ title: '정기 모임', endDate: '2027-03-01' }));
  act(() => view.result.current.updateForm({ startDate: '2027-03-01' }));
  act(() => view.result.current.updateSession({ selectedCardinalId: 1, recurrenceType: 'WEEKLY' }));
  return view;
}

describe('useCreateSessionForm 반복 기간', () => {
  beforeEach(() => mockMutate.mockClear());

  it('기간이 반복 주기 이상이면 저장할 수 없고, 종료 일자를 고치면 저장된다', () => {
    const { result } = renderWeeklyForm();
    act(() => result.current.updateForm({ endDate: '2027-03-29' }));

    expect(result.current.isValid).toBe(false);
    act(() => result.current.submit());
    expect(mockMutate).not.toHaveBeenCalled();

    act(() => result.current.updateForm({ endDate: '2027-03-02' }));
    act(() => result.current.submit());

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        end: '2027-03-02T23:55:00',
        recurrenceType: 'WEEKLY',
        recurrenceEndDate: '2027-03-29',
      }),
      expect.anything(),
    );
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
