import { act, renderHook } from '@testing-library/react';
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
    creatorClubMemberId: 1,
    creatorProfileImageUrl: null,
    sessionGroupId: 1,
    recurrenceType: 'WEEKLY',
    recurrenceEndDate: '2026-06-25',
    ...overrides,
  };
}

function renderForm(isRecurring = true, isChildOfRecurringGroup = isRecurring) {
  return renderHook(() =>
    useEditSessionForm({
      sessionId: 10,
      isRecurring,
      isChildOfRecurringGroup,
      groupId: 1,
      recurrenceType: isRecurring ? 'WEEKLY' : 'NONE',
      onClose: jest.fn(),
    }),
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

  describe('종료된 세션 포함 여부', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([
      ['종료 직후', '2026-06-04T21:00:00+09:00', true],
      ['진행 중', '2026-06-04T20:59:00+09:00', false],
      ['시작 전', '2026-06-01T00:00:00+09:00', false],
    ])('%s(%s)이면 두 저장 범위 모두 종료 여부를 %s로 넘긴다', (_, now, includesEnded) => {
      jest.setSystemTime(new Date(now));
      const { result } = renderForm();

      act(() => result.current.confirmSave('this'));
      act(() => result.current.confirmSave('all'));

      expect(mockSubmitUpdate.mock.calls.map((call) => [call[2], call[4].includesEnded])).toEqual([
        ['THIS_ONLY', includesEnded],
        ['THIS_AND_FUTURE', includesEnded],
      ]);
    });

    it('여러 날 진행하는 단일 세션은 저장된 종료 일시 전까지 종료로 보지 않는다', () => {
      jest.setSystemTime(new Date('2026-06-05T12:00:00+09:00'));
      mockDetail = createDetail({ end: '2026-06-06T21:00:00', recurrenceType: null });
      const { result } = renderForm(false);

      act(() => result.current.submit());

      expect(mockSubmitUpdate.mock.calls[0][4].includesEnded).toBe(false);
    });

    it('종료된 세션의 일시를 미래로 바꿔도 기존 일시로 판단한다', () => {
      jest.setSystemTime(new Date('2026-06-05T00:00:00+09:00'));
      const { result } = renderForm(false);

      act(() => result.current.updateForm({ startDate: '2026-07-02', endDate: '2026-07-02' }));
      act(() => result.current.submit());

      expect(mockSubmitUpdate.mock.calls[0][4].includesEnded).toBe(true);
    });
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

  it('반복 묶음 자체를 수정하면 범위를 묻지 않고 첫 회차부터 전체에 저장한다', () => {
    const { result } = renderForm(true, false);

    act(() => result.current.updateForm({ title: '새 제목' }));
    act(() => result.current.submit());

    expect(result.current.saveConfirmOpen).toBe(false);
    expect(mockSubmitUpdate).toHaveBeenCalledTimes(1);
    expect(mockSubmitUpdate).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ title: '새 제목' }),
      'THIS_AND_FUTURE',
      false,
      expect.anything(),
    );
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

  it('반복 설정을 바꾸면서 기간이 주기 이상이면 이유를 알리고 저장을 막는다', () => {
    const { result } = renderForm();

    act(() => result.current.updateForm({ endDate: '2027-06-05' }));
    expect(result.current.isValid).toBe(true);

    act(() => result.current.updateSessionOptions({ recurrenceType: 'DAILY' }));
    expect(result.current.dateRangeError).toBe(
      '매일 반복하려면 시작부터 종료까지 24시간보다 짧아야 합니다.',
    );
    expect(result.current.isValid).toBe(false);

    act(() => result.current.updateSessionOptions({ recurrenceType: 'NONE' }));
    expect(result.current.dateRangeError).toBeUndefined();
    expect(result.current.isValid).toBe(true);
  });

  describe('회차 기간 오류', () => {
    const LONG_END = { endDate: '2026-07-02' };

    // 상세 응답에 반복 주기가 없어도 목록의 그룹 값으로 판정해야 함
    beforeEach(() => {
      mockDetail = createDetail({ recurrenceType: undefined, recurrenceEndDate: undefined });
    });

    it('반복 묶음을 수정하면 이유를 알리고 저장을 막는다', () => {
      const { result } = renderForm(true, false);
      act(() => result.current.updateForm(LONG_END));
      act(() => result.current.submit());

      expect(mockSubmitUpdate).not.toHaveBeenCalled();
      expect(result.current.isValid).toBe(false);
      expect(result.current.dateRangeError).toBe(
        '매주 반복하려면 시작부터 종료까지 7일보다 짧아야 합니다.',
      );
    });

    it('한 회차 수정은 막지 않고, 이후 모두 저장할 수 없는 이유를 저장 범위 선택에 넘긴다', () => {
      const { result } = renderForm();
      act(() => result.current.updateForm(LONG_END));
      act(() => result.current.submit());

      expect(result.current.dateRangeError).toBeUndefined();
      expect(result.current.saveConfirmOpen).toBe(true);
      expect(result.current.saveAllError).toContain('7일보다 짧아야');
    });

    it('주기보다 짧은 1박 2일과 단일 세션은 그대로 저장된다', () => {
      const recurring = renderForm(true, false).result;
      act(() => recurring.current.updateForm({ endDate: '2026-06-05' }));
      act(() => recurring.current.submit());

      const single = renderForm(false).result;
      act(() => single.current.updateForm(LONG_END));
      act(() => single.current.submit());

      expect(mockSubmitUpdate).toHaveBeenCalledTimes(2);
    });
  });
});
