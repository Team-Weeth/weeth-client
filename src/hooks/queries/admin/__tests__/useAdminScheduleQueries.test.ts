import { onlineManager } from '@tanstack/react-query';
import { renderHook, waitFor, act } from '@testing-library/react';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  EVENT_CREATE_TIMEOUT_MESSAGE,
  SESSION_CREATE_TIMEOUT_MESSAGE,
} from '@/constants/admin/schedule.constants';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import {
  isSessionForceRequiredError,
  isSessionInProgressDeleteError,
  useAdminMonthlySessionList,
  useAdminUpcomingSchedules,
  useCreateSchedule,
  useCreateSession,
  useUpdateSession,
  useDeleteSession,
  useDeleteSessionGroup,
  useUpdateSchedule,
  useDeleteSchedule,
} from '@/hooks/queries/admin/useAdminScheduleQueries';

jest.mock('@/lib/apis/adminSchedule', () => ({
  adminScheduleApi: {
    getMonthlySchedules: jest.fn(),
    getSessionList: jest.fn(),
    createEvent: jest.fn(),
    createSession: jest.fn(),
    updateSession: jest.fn(),
    deleteSession: jest.fn(),
    deleteSessionGroup: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
  },
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
const mockToast = jest.fn();
jest.mock('@/stores/useToastStore', () => ({
  toast: (...args: unknown[]) => mockToast(...args),
  toastSuccess: (...args: unknown[]) => mockToastSuccess(...args),
  toastError: (...args: unknown[]) => mockToastError(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

function createAxiosError(code?: number): AxiosError {
  const error = new AxiosError('Request failed');
  error.response = {
    data: code !== undefined ? { code } : {},
    status: 400,
    statusText: 'Bad Request',
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  };
  return error;
}

describe('isSessionForceRequiredError', () => {
  it('AxiosError가 아니면 false를 반환한다', () => {
    expect(isSessionForceRequiredError(new Error('generic'))).toBe(false);
    expect(isSessionForceRequiredError(null)).toBe(false);
    expect(isSessionForceRequiredError('string error')).toBe(false);
  });

  it('force 필요 코드(20305)이면 true를 반환한다', () => {
    expect(isSessionForceRequiredError(createAxiosError(20305))).toBe(true);
  });

  it('force 필요 코드(20306)이면 true를 반환한다', () => {
    expect(isSessionForceRequiredError(createAxiosError(20306))).toBe(true);
  });

  it('다른 에러 코드이면 false를 반환한다', () => {
    expect(isSessionForceRequiredError(createAxiosError(20800))).toBe(false);
  });

  it('코드가 없는 AxiosError이면 false를 반환한다', () => {
    expect(isSessionForceRequiredError(createAxiosError())).toBe(false);
  });
});

describe('isSessionInProgressDeleteError', () => {
  it('출석 진행 중 삭제 거부 코드(20310)이면 true를 반환한다', () => {
    expect(isSessionInProgressDeleteError(createAxiosError(20310))).toBe(true);
  });

  it.each([20305, 20306, undefined])('코드가 %s이면 false를 반환한다', (code) => {
    expect(isSessionInProgressDeleteError(createAxiosError(code))).toBe(false);
  });
});

describe('useAdminUpcomingSchedules', () => {
  afterEach(() => jest.useRealTimers());

  it('오늘부터 1년 범위를 조회한다', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval'] });
    jest.setSystemTime(new Date(2026, 11, 11, 9));
    jest
      .mocked(adminScheduleApi.getMonthlySchedules)
      .mockResolvedValue({ data: { data: { schedules: [] } } } as never);

    const { result } = renderHook(() => useAdminUpcomingSchedules(7), {
      wrapper: createWrapper(createQueryClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(adminScheduleApi.getMonthlySchedules).toHaveBeenCalledWith(
      'club-1',
      '2026-12-11T00:00:00',
      '2027-12-11T23:59:59',
      7,
    );
  });
});

describe('useAdminMonthlySessionList', () => {
  it('세션 목록을 조회한다', async () => {
    const mockData = { thisWeek: [], sessions: [] };
    (adminScheduleApi.getSessionList as jest.Mock).mockResolvedValue({
      data: { data: mockData },
    });

    const { result } = renderHook(() => useAdminMonthlySessionList(2026, 6), {
      wrapper: createWrapper(createQueryClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(mockData);
    expect(adminScheduleApi.getSessionList).toHaveBeenCalledWith('club-1', {
      cardinal: undefined,
      period: { start: '2026-06-01T00:00:00', end: '2026-06-30T23:59:59' },
    });
  });

  it('기수 필터를 전달한다', async () => {
    (adminScheduleApi.getSessionList as jest.Mock).mockResolvedValue({
      data: { data: { thisWeek: [], sessions: [] } },
    });

    const { result } = renderHook(() => useAdminMonthlySessionList(2026, 2, 7), {
      wrapper: createWrapper(createQueryClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminScheduleApi.getSessionList).toHaveBeenCalledWith('club-1', {
      cardinal: 7,
      period: { start: '2026-02-01T00:00:00', end: '2026-02-28T23:59:59' },
    });
  });
});

describe('useCreateSchedule', () => {
  it('성공 시 쿼리를 무효화하고 토스트를 표시한다', async () => {
    (adminScheduleApi.createEvent as jest.Mock).mockResolvedValue({
      data: { data: 'ok' },
    });
    const qc = createQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');

    const { result } = renderHook(() => useCreateSchedule(), {
      wrapper: createWrapper(qc),
    });

    await act(async () => {
      result.current.mutate({
        title: '테스트',
        content: '',
        location: '',
        cardinal: 7,
        start: '2026-06-01T10:00:00',
        end: '2026-06-01T12:00:00',
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidateSpy).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalledWith('일정이 생성되었습니다');
  });

  it('에러 시 토스트를 표시한다', async () => {
    (adminScheduleApi.createEvent as jest.Mock).mockRejectedValue(createAxiosError(20800));

    const { result } = renderHook(() => useCreateSchedule(), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({
        title: '테스트',
        content: '',
        location: '',
        cardinal: 7,
        start: '2026-06-01T10:00:00',
        end: '2026-06-01T12:00:00',
      });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockToastError).toHaveBeenCalledWith('존재하지 않는 일정입니다.');
  });
});

describe('useCreateSession', () => {
  it('성공 시 토스트와 콜백을 호출한다', async () => {
    (adminScheduleApi.createSession as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const onSuccess = jest.fn();

    const { result } = renderHook(() => useCreateSession({ onSuccess }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({
        title: '세션',
        content: '',
        location: '',
        cardinal: 7,
        start: '2026-06-01T10:00:00',
        end: '2026-06-01T12:00:00',
        recurrenceType: null,
        recurrenceEndDate: null,
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockToastSuccess).toHaveBeenCalledWith('세션이 생성되었습니다');
    expect(onSuccess).toHaveBeenCalled();
  });

  describe('시간 초과', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const gatewayTimeout = createAxiosError();
    gatewayTimeout.response!.status = 504;

    it.each<[string, AxiosError]>([
      ['클라이언트 제한 시간', new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED')],
      ['게이트웨이 504', gatewayTimeout],
    ])(
      '%s: 생성 여부를 확인하라고 안내하고 목록을 바로, 그리고 잠시 뒤 다시 조회한다',
      async (_, error) => {
        (adminScheduleApi.createSession as jest.Mock).mockRejectedValue(error);
        const queryClient = createQueryClient();
        const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
        const { result } = renderHook(() => useCreateSession(), {
          wrapper: createWrapper(queryClient),
        });

        await act(async () => {
          result.current.mutate({} as never);
          await jest.advanceTimersByTimeAsync(0);
        });

        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: SESSION_CREATE_TIMEOUT_MESSAGE }),
        );
        expect(mockToastError).not.toHaveBeenCalled();
        expect(invalidate).toHaveBeenCalledTimes(2);

        await act(async () => {
          await jest.advanceTimersByTimeAsync(10_000);
        });
        expect(invalidate).toHaveBeenCalledTimes(4);
      },
    );
  });
});

describe('useUpdateSession', () => {
  it('성공 시 토스트와 콜백을 호출한다', async () => {
    (adminScheduleApi.updateSession as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const onSuccess = jest.fn();

    const { result } = renderHook(() => useUpdateSession({ onSuccess }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({
        sessionId: 1,
        body: { title: '수정', content: '', location: '', start: '', end: '' },
        scope: 'THIS_ONLY',
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockToastSuccess).toHaveBeenCalledWith('세션이 수정되었습니다');
    expect(onSuccess).toHaveBeenCalled();
  });

  it('force 필요 에러 시 토스트 없이 콜백만 호출한다', async () => {
    (adminScheduleApi.updateSession as jest.Mock).mockRejectedValue(createAxiosError(20305));
    const onError = jest.fn();

    const { result } = renderHook(() => useUpdateSession({ onError }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({
        sessionId: 1,
        body: { title: '수정', content: '', location: '', start: '', end: '' },
      });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });
});

describe('useDeleteSession', () => {
  it('성공 시 토스트와 콜백을 호출한다', async () => {
    (adminScheduleApi.deleteSession as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const onSuccess = jest.fn();

    const { result } = renderHook(() => useDeleteSession({ onSuccess }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({ sessionId: 1, scope: 'THIS_ONLY' });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockToastSuccess).toHaveBeenCalledWith('세션이 삭제되었습니다');
    expect(onSuccess).toHaveBeenCalled();
  });

  it('force 필요 에러(20306) 시 토스트 없이 콜백만 호출한다', async () => {
    (adminScheduleApi.deleteSession as jest.Mock).mockRejectedValue(createAxiosError(20306));
    const onError = jest.fn();

    const { result } = renderHook(() => useDeleteSession({ onError }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({ sessionId: 1 });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });

  it('출석 진행 중 에러(20310) 시 토스트 없이 콜백만 호출한다', async () => {
    (adminScheduleApi.deleteSession as jest.Mock).mockRejectedValue(createAxiosError(20310));
    const onError = jest.fn();

    const { result } = renderHook(() => useDeleteSession({ onError }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({ sessionId: 1 });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });
});

describe('useDeleteSessionGroup', () => {
  it('성공 시 토스트와 콜백을 호출한다', async () => {
    (adminScheduleApi.deleteSessionGroup as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const onSuccess = jest.fn();

    const { result } = renderHook(() => useDeleteSessionGroup({ onSuccess }), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate({ groupId: 10 });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockToastSuccess).toHaveBeenCalledWith('세션 그룹이 삭제되었습니다');
    expect(onSuccess).toHaveBeenCalled();
  });
});

describe('useUpdateSchedule', () => {
  it('성공 시 쿼리를 무효화하고 토스트를 표시한다', async () => {
    (adminScheduleApi.updateEvent as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const qc = createQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');

    const { result } = renderHook(() => useUpdateSchedule(), {
      wrapper: createWrapper(qc),
    });

    await act(async () => {
      result.current.mutate({
        eventId: 1,
        body: { title: '수정', content: '', location: '', start: '', end: '' },
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidateSpy).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalledWith('일정이 수정되었습니다');
  });
});

describe('수정 성공 시 일정 상세 캐시', () => {
  const body = { title: '수정', content: '', location: '', start: '', end: '' };

  it.each([
    ['세션', 'SESSION', () => useUpdateSession(), { sessionId: 1, body }],
    ['일반 일정', 'EVENT', () => useUpdateSchedule(), { eventId: 1, body }],
  ] as const)(
    '%s 수정 후 화면에 없는 상세 캐시를 제거한다',
    async (_, type, useUpdate, variables) => {
      jest.mocked(adminScheduleApi.updateSession).mockResolvedValue({} as never);
      jest.mocked(adminScheduleApi.updateEvent).mockResolvedValue({} as never);
      const qc = createQueryClient();
      const otherDetailKey = adminQueryKeys.scheduleDetail('club-1', type, 2);
      const monthlyKey = adminQueryKeys.monthlySchedule('club-1', 2026, 6);
      qc.setQueryData(otherDetailKey, { title: '예전 제목' });
      qc.setQueryData(monthlyKey, { schedules: [] });

      const { result } = renderHook(
        () => useUpdate() as { mutateAsync: (v: unknown) => Promise<unknown> },
        { wrapper: createWrapper(qc) },
      );
      await act(async () => {
        await result.current.mutateAsync(variables);
      });

      expect(qc.getQueryData(otherDetailKey)).toBeUndefined();
      expect(qc.getQueryData(monthlyKey)).toBeDefined();
    },
  );
});

describe('useDeleteSchedule', () => {
  it('성공 시 콜백·쿼리 무효화·토스트를 수행한다', async () => {
    (adminScheduleApi.deleteEvent as jest.Mock).mockResolvedValue({
      data: { data: null },
    });
    const onSuccess = jest.fn();
    const qc = createQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');

    const { result } = renderHook(() => useDeleteSchedule({ onSuccess }), {
      wrapper: createWrapper(qc),
    });

    await act(async () => {
      result.current.mutate(1);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(onSuccess).toHaveBeenCalled();
    expect(invalidateSpy).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalledWith('일정이 삭제되었습니다');
  });

  it('에러 시 토스트를 표시한다', async () => {
    (adminScheduleApi.deleteEvent as jest.Mock).mockRejectedValue(createAxiosError(20800));

    const { result } = renderHook(() => useDeleteSchedule(), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(async () => {
      result.current.mutate(1);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockToastError).toHaveBeenCalledWith('존재하지 않는 일정입니다.');
  });
});

describe('저장 중 다시 저장', () => {
  const body = {} as never;
  const wrap = () => ({ wrapper: createWrapper(createQueryClient()) });
  const cases: [string, jest.Mock, () => { current: { save: () => void } }][] = [
    [
      '일반 일정 생성',
      adminScheduleApi.createEvent as jest.Mock,
      () =>
        renderHook(() => {
          const { mutate } = useCreateSchedule();
          return { save: () => mutate(body) };
        }, wrap()).result,
    ],
    [
      '일반 일정 수정',
      adminScheduleApi.updateEvent as jest.Mock,
      () =>
        renderHook(() => {
          const { mutate } = useUpdateSchedule();
          return { save: () => mutate({ eventId: 1, body }) };
        }, wrap()).result,
    ],
    [
      '세션 생성',
      adminScheduleApi.createSession as jest.Mock,
      () =>
        renderHook(() => {
          const { mutate } = useCreateSession();
          return { save: () => mutate(body) };
        }, wrap()).result,
    ],
    [
      '세션 수정',
      adminScheduleApi.updateSession as jest.Mock,
      () =>
        renderHook(() => {
          const { mutate } = useUpdateSession();
          return { save: () => mutate({ sessionId: 1, body }) };
        }, wrap()).result,
    ],
  ];

  it.each(cases)(
    '%s: 다시 렌더링되기 전에 두 번 저장해도 한 번만 요청하고, 실패하면 다시 저장할 수 있다',
    async (_, api, renderSave) => {
      api.mockRejectedValueOnce(createAxiosError(21104));
      const result = renderSave();

      act(() => {
        result.current.save();
        result.current.save();
      });
      await waitFor(() => expect(mockToastError).toHaveBeenCalledTimes(1));
      expect(api).toHaveBeenCalledTimes(1);

      api.mockResolvedValueOnce({ data: { data: null } });
      act(() => result.current.save());
      await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledTimes(1));
      expect(api).toHaveBeenCalledTimes(2);
    },
  );
});

describe('권한이 해제된 뒤 저장', () => {
  it.each([
    [21103, '동아리 멤버가 아니어서 처리할 수 없어요.'],
    [21104, '관리자 권한이 없어 처리할 수 없어요.'],
    [21106, '비활성 멤버는 처리할 수 없어요.'],
  ])('%s이면 원인을 안내한다', async (code, message) => {
    jest.mocked(adminScheduleApi.createEvent).mockRejectedValue(createAxiosError(code));
    const { result } = renderHook(() => useCreateSchedule(), {
      wrapper: createWrapper(createQueryClient()),
    });

    act(() => result.current.mutate({} as never));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith(message));
  });
});

describe('일반 일정 생성 시간 초과', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('생성 여부 확인을 안내하고 목록을 바로, 잠시 뒤 한 번 더 조회한다', async () => {
    jest
      .mocked(adminScheduleApi.createEvent)
      .mockRejectedValue(new AxiosError('timeout', AxiosError.ECONNABORTED));
    const qc = createQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCreateSchedule(), { wrapper: createWrapper(qc) });

    await act(async () => {
      result.current.mutate({} as never);
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: EVENT_CREATE_TIMEOUT_MESSAGE }),
    );
    expect(mockToastError).not.toHaveBeenCalled();
    expect(invalidateSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(invalidateSpy).toHaveBeenCalledTimes(2);
    expect(invalidateSpy).toHaveBeenLastCalledWith({
      queryKey: adminQueryKeys.schedules('club-1'),
    });
  });
});

describe('오프라인에서 저장·삭제', () => {
  afterEach(() => onlineManager.setOnline(true));

  const wrap = () => ({ wrapper: createWrapper(createQueryClient()) });
  const body = {} as never;
  const cases: [string, jest.Mock, () => { current: { mutate: () => void } }][] = [
    [
      '일반 일정 생성',
      adminScheduleApi.createEvent as jest.Mock,
      () => renderHook(() => bind(useCreateSchedule(), body), wrap()).result,
    ],
    [
      '세션 생성',
      adminScheduleApi.createSession as jest.Mock,
      () => renderHook(() => bind(useCreateSession(), body), wrap()).result,
    ],
    [
      '일반 일정 수정',
      adminScheduleApi.updateEvent as jest.Mock,
      () => renderHook(() => bind(useUpdateSchedule(), { eventId: 1, body }), wrap()).result,
    ],
    [
      '세션 수정',
      adminScheduleApi.updateSession as jest.Mock,
      () => renderHook(() => bind(useUpdateSession(), { sessionId: 1, body }), wrap()).result,
    ],
    [
      '일반 일정 삭제',
      adminScheduleApi.deleteEvent as jest.Mock,
      () => renderHook(() => bind(useDeleteSchedule(), 1), wrap()).result,
    ],
    [
      '세션 삭제',
      adminScheduleApi.deleteSession as jest.Mock,
      () => renderHook(() => bind(useDeleteSession(), { sessionId: 1 }), wrap()).result,
    ],
    [
      '세션 그룹 삭제',
      adminScheduleApi.deleteSessionGroup as jest.Mock,
      () => renderHook(() => bind(useDeleteSessionGroup(), { groupId: 1 }), wrap()).result,
    ],
  ];

  function bind<T>(mutation: { mutate: (variables: T) => void }, variables: T) {
    return { mutate: () => mutation.mutate(variables) };
  }

  it.each(cases)(
    '%s: 바로 오류를 알리고, 다시 연결돼도 저절로 실행하지 않는다',
    async (_, api, renderMutation) => {
      api.mockRejectedValue(new AxiosError('Network Error'));
      onlineManager.setOnline(false);
      const result = renderMutation();

      act(() => result.current.mutate());
      await waitFor(() => expect(mockToastError).toHaveBeenCalledTimes(1));
      await act(async () => onlineManager.setOnline(true));

      expect(api).toHaveBeenCalledTimes(1);
      expect(mockToastSuccess).not.toHaveBeenCalled();
    },
  );
});
