import { act, renderHook } from '@testing-library/react';
import { RECURRENCE_PERIOD_MESSAGE } from '@/constants/admin/schedule.constants';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import type { AdminScheduleDetail } from '@/types/admin/schedule';

const mockSubmitUpdate = jest.fn();
let mockDetail: AdminScheduleDetail;

jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useAdminSessionDetail: () => ({ data: mockDetail }),
}));
jest.mock('@/hooks/admin/useSessionMutations', () => ({
  useSessionMutations: () => ({
    submitUpdate: mockSubmitUpdate,
    submitDeleteSession: jest.fn(),
    submitDeleteGroup: jest.fn(),
    isUpdating: false,
    forceConfirmDialog: null,
  }),
}));

function createDetail(overrides: Partial<AdminScheduleDetail> = {}): AdminScheduleDetail {
  return {
    id: 10,
    type: 'SESSION',
    title: '정기 모임',
    description: '설명',
    location: '공학관',
    cardinal: 7,
    start: '2026-06-04T19:00:00',
    end: '2026-06-04T21:00:00',
    creatorName: '홍길동',
    sessionGroupId: 1,
    recurrenceType: 'WEEKLY',
    recurrenceEndDate: '2026-06-25',
    ...overrides,
  };
}

function renderForm(isRecurring = true) {
  return renderHook(() =>
    useEditSessionForm({ sessionId: 10, isRecurring, groupId: 1, onClose: jest.fn() }),
  );
}

function submittedBody() {
  return mockSubmitUpdate.mock.calls[0][1];
}

describe('useEditSessionForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDetail = createDetail();
  });

  it('상세 응답의 기수·반복 설정으로 초기값을 채운다', () => {
    const { result } = renderForm();

    expect(result.current.sessionOptions).toEqual({
      cardinal: 7,
      recurrenceType: 'WEEKLY',
      recurrenceEndDate: '2026-06-25',
    });
    expect(result.current.form.content).toBe('설명');
  });

  it('단일 정기모임은 반복 안 함, 반복 종료일은 종료 일자로 초기화한다', () => {
    mockDetail = createDetail({
      sessionGroupId: null,
      recurrenceType: null,
      recurrenceEndDate: null,
    });
    const { result } = renderForm(false);

    expect(result.current.sessionOptions).toEqual({
      cardinal: 7,
      recurrenceType: 'NONE',
      recurrenceEndDate: '2026-06-04',
    });
  });

  it('기수·반복 설정을 바꾸지 않으면 해당 필드를 보내지 않는다', () => {
    const { result } = renderForm(false);

    act(() => result.current.updateForm({ title: '새 제목' }));
    act(() => result.current.submit());

    const body = submittedBody();
    expect(body.title).toBe('새 제목');
    expect(body).not.toHaveProperty('cardinal');
    expect(body).not.toHaveProperty('recurrenceType');
    expect(body).not.toHaveProperty('recurrenceEndDate');
  });

  it('기수만 바꾸면 cardinal만 추가로 보내고, 반복 세션은 저장 범위를 묻는다', () => {
    const { result } = renderForm();

    act(() => result.current.updateSessionOptions({ cardinal: 8 }));
    act(() => result.current.submit());

    expect(mockSubmitUpdate).not.toHaveBeenCalled();
    expect(result.current.saveConfirmOpen).toBe(true);

    act(() => result.current.confirmSave('this'));
    expect(submittedBody()).toMatchObject({ cardinal: 8 });
    expect(submittedBody()).not.toHaveProperty('recurrenceType');
  });

  it('반복 세션의 반복 종료일만 바꾸면 범위를 묻지 않고 THIS_AND_FUTURE로 종료일만 보낸다', () => {
    const { result } = renderForm();

    act(() => result.current.updateSessionOptions({ recurrenceEndDate: '2026-07-30' }));
    act(() => result.current.submit());

    expect(result.current.saveConfirmOpen).toBe(false);
    expect(mockSubmitUpdate).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ recurrenceEndDate: '2026-07-30' }),
      'THIS_AND_FUTURE',
      false,
      expect.anything(),
    );
    expect(submittedBody()).not.toHaveProperty('recurrenceType');
  });

  it('반복 해제는 recurrenceType NONE만 보낸다', () => {
    const { result } = renderForm();

    act(() => result.current.updateSessionOptions({ recurrenceType: 'NONE' }));
    act(() => result.current.submit());

    expect(submittedBody()).toMatchObject({ recurrenceType: 'NONE' });
    expect(submittedBody()).not.toHaveProperty('recurrenceEndDate');
    expect(mockSubmitUpdate.mock.calls[0][2]).toBe('THIS_AND_FUTURE');
  });

  it('단일 정기모임을 반복으로 바꾸면 반복 유형과 종료일을 함께 보낸다', () => {
    mockDetail = createDetail({
      sessionGroupId: null,
      recurrenceType: null,
      recurrenceEndDate: null,
    });
    const { result } = renderForm(false);

    act(() =>
      result.current.updateSessionOptions({
        recurrenceType: 'DAILY',
        recurrenceEndDate: '2026-06-10',
      }),
    );
    act(() => result.current.submit());

    expect(submittedBody()).toMatchObject({
      recurrenceType: 'DAILY',
      recurrenceEndDate: '2026-06-10',
    });
    expect(mockSubmitUpdate.mock.calls[0][2]).toBe('THIS_ONLY');
  });

  it('반복 설정을 바꾸지 않으면 종료 일자를 반복 종료일 뒤로 옮겨도 저장할 수 있다', () => {
    const { result } = renderForm();

    act(() => result.current.updateForm({ startDate: '2026-07-02', endDate: '2026-07-02' }));

    expect(result.current.isValid).toBe(true);
  });

  it('반복 종료일이 종료 일자보다 앞서면 저장할 수 없다', () => {
    const { result } = renderForm();

    act(() => result.current.updateSessionOptions({ recurrenceEndDate: '2026-06-01' }));

    expect(result.current.isRecurrenceEndValid).toBe(false);
    expect(result.current.isValid).toBe(false);
  });

  it('반복 설정을 바꾸면서 종료 일자가 1년을 넘으면 이유를 알리고 저장을 막는다', () => {
    const { result } = renderForm();

    act(() => result.current.updateForm({ endDate: '2027-06-05' }));
    expect(result.current.isValid).toBe(true);

    act(() => result.current.updateSessionOptions({ recurrenceType: 'DAILY' }));
    expect(result.current.dateRangeError).toBe(RECURRENCE_PERIOD_MESSAGE);
    expect(result.current.isValid).toBe(false);

    act(() => result.current.updateSessionOptions({ recurrenceType: 'NONE' }));
    expect(result.current.dateRangeError).toBeUndefined();
    expect(result.current.isValid).toBe(true);
  });
});
