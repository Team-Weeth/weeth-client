import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useSessionMutations } from '@/hooks/admin/useSessionMutations';
import {
  useDeleteSession,
  useDeleteSessionGroup,
} from '@/hooks/queries/admin/useAdminScheduleQueries';

const mockDeleteSession = jest.fn();
const mockDeleteSessionGroup = jest.fn();
const mockUpdateSession = jest.fn();

jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => {
  const actual = jest.requireActual('@/hooks/queries/admin/useAdminScheduleQueries');
  return {
    isSessionForceRequiredError: actual.isSessionForceRequiredError,
    isSessionInProgressDeleteError: actual.isSessionInProgressDeleteError,
    useUpdateSession: () => ({ mutate: mockUpdateSession, isPending: false }),
    useDeleteSession: jest.fn(),
    useDeleteSessionGroup: jest.fn(),
  };
});

function createAxiosError(code: number): AxiosError {
  const error = new AxiosError('Request failed');
  error.response = {
    data: { code },
    status: 409,
    statusText: 'Conflict',
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  };
  return error;
}

/** mutate 호출 시 두 번째 인자의 onError로 지정한 에러를 전달하는 대역 */
function rejectWith(mock: jest.Mock, code: number) {
  mock.mockImplementation((_vars, options) => options?.onError?.(createAxiosError(code)));
}

function renderMutations() {
  const hook = renderHook(() => useSessionMutations());
  const view = render(<>{hook.result.current.forceConfirmDialog}</>);
  const rerenderDialogs = () => view.rerender(<>{hook.result.current.forceConfirmDialog}</>);
  return { hook, rerenderDialogs };
}

describe('useSessionMutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useDeleteSession).mockReturnValue({
      mutate: mockDeleteSession,
    } as unknown as ReturnType<typeof useDeleteSession>);
    jest.mocked(useDeleteSessionGroup).mockReturnValue({
      mutate: mockDeleteSessionGroup,
    } as unknown as ReturnType<typeof useDeleteSessionGroup>);
  });

  it.each([
    [
      '세션 삭제',
      (h: ReturnType<typeof useSessionMutations>) => h.submitDeleteSession(1, 'THIS_ONLY'),
    ],
    ['그룹 삭제', (h: ReturnType<typeof useSessionMutations>) => h.submitDeleteGroup(1)],
  ])('%s가 출석 진행 중(20310)으로 거부되면 삭제 불가 안내를 띄운다', async (_, submit) => {
    rejectWith(mockDeleteSession, 20310);
    rejectWith(mockDeleteSessionGroup, 20310);
    const { hook, rerenderDialogs } = renderMutations();

    act(() => submit(hook.result.current));
    rerenderDialogs();

    expect(
      screen.getByRole('alertdialog', { name: /출석 진행 중인 세션은\s*삭제 할 수 없어요\./ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
  });

  it('출석 진행 중 안내는 force 재요청 확인을 띄우지 않고, 확인을 누르면 닫힌다', async () => {
    rejectWith(mockDeleteSession, 20310);
    const user = userEvent.setup();
    const { hook, rerenderDialogs } = renderMutations();

    act(() => hook.result.current.submitDeleteSession(1, 'THIS_ONLY'));
    rerenderDialogs();
    expect(
      screen.queryByRole('alertdialog', { name: '출석 데이터가 있어요' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '확인' }));
    rerenderDialogs();

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockDeleteSession).toHaveBeenCalledTimes(1);
  });

  it('CLOSED 포함(20306)이면 기존처럼 force 재요청 확인을 띄운다', () => {
    rejectWith(mockDeleteSession, 20306);
    const { hook, rerenderDialogs } = renderMutations();

    act(() => hook.result.current.submitDeleteSession(1, 'THIS_ONLY'));
    rerenderDialogs();

    expect(screen.getByRole('alertdialog', { name: '출석 데이터가 있어요' })).toBeInTheDocument();
  });

  describe('종료된 세션이 포함된 수정', () => {
    const body = {
      title: '정기 모임',
      content: '',
      location: '',
      start: '2026-06-04T19:00:00',
      end: '2026-06-04T21:00:00',
    };

    it.each([
      ['THIS_ONLY', '수정'],
      ['THIS_AND_FUTURE', '모두 수정'],
    ] as const)(
      '%s 범위면 요청 전에 확인하고, 동의하면 force=true로 한 번만 저장한다',
      async (scope, label) => {
        const user = userEvent.setup();
        const { hook, rerenderDialogs } = renderMutations();

        act(() =>
          hook.result.current.submitUpdate(10, body, scope, false, { includesEnded: true }),
        );
        rerenderDialogs();
        expect(
          screen.getByRole('alertdialog', { name: '종료된 세션이 포함되어 있어요' }),
        ).toBeInTheDocument();
        expect(mockUpdateSession).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: label }));

        expect(mockUpdateSession).toHaveBeenCalledTimes(1);
        expect(mockUpdateSession).toHaveBeenCalledWith(
          { sessionId: 10, body, scope, force: true },
          expect.anything(),
        );
      },
    );

    it('취소하면 저장을 요청하지 않는다', async () => {
      const user = userEvent.setup();
      const { hook, rerenderDialogs } = renderMutations();

      act(() =>
        hook.result.current.submitUpdate(10, body, 'THIS_ONLY', false, { includesEnded: true }),
      );
      rerenderDialogs();
      await user.click(screen.getByRole('button', { name: '취소' }));
      rerenderDialogs();

      expect(mockUpdateSession).not.toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('종료된 세션이 없으면 확인 없이 저장한다', () => {
      const { hook, rerenderDialogs } = renderMutations();

      act(() =>
        hook.result.current.submitUpdate(10, body, 'THIS_ONLY', false, { includesEnded: false }),
      );
      rerenderDialogs();

      expect(mockUpdateSession).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });

  it('반복 설정 수정이 마감 회차 포함(20305)으로 거부되면 확인 후 같은 본문으로 force=true 재요청한다', async () => {
    mockUpdateSession.mockImplementationOnce((_vars, options) =>
      options?.onError?.(createAxiosError(20305)),
    );
    const user = userEvent.setup();
    const { hook, rerenderDialogs } = renderMutations();
    const body = {
      title: '정기 모임',
      content: '',
      location: '',
      start: '2026-06-04T19:00:00',
      end: '2026-06-04T21:00:00',
      recurrenceType: 'MONTHLY' as const,
      recurrenceEndDate: '2026-12-31',
    };

    act(() => hook.result.current.submitUpdate(10, body, 'THIS_AND_FUTURE'));
    rerenderDialogs();
    await user.click(screen.getByRole('button', { name: '모두 수정' }));

    expect(mockUpdateSession).toHaveBeenLastCalledWith(
      { sessionId: 10, body, scope: 'THIS_AND_FUTURE', force: true },
      expect.anything(),
    );
  });
});
