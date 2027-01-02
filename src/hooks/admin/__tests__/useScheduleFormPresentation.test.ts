import { act, renderHook, waitFor } from '@testing-library/react';
import { useIsScheduleFormInPage } from '@/hooks/admin/useScheduleFormPresentation';
import {
  useCreateSchedule,
  useCreateSession,
  useDeleteSchedule,
  useDeleteSession,
  useDeleteSessionGroup,
  useUpdateSchedule,
  useUpdateSession,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { createQueryClient, createWrapper } from '@/test-utils/query';

let mockIsTablet = false;
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => mockIsTablet }));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({
  toast: jest.fn(),
  toastError: jest.fn(),
  toastSuccess: jest.fn(),
}));

type ApiName = keyof typeof adminScheduleApi;
type UseRequest = () => { mutate: (variables: never) => void; isPending: boolean };

const SAVES: [string, ApiName, UseRequest][] = [
  ['일반 일정 생성', 'createEvent', useCreateSchedule],
  ['일반 일정 수정', 'updateEvent', useUpdateSchedule],
  ['세션 생성', 'createSession', useCreateSession],
  ['세션 수정', 'updateSession', useUpdateSession],
];
const DELETES: [string, ApiName, UseRequest][] = [
  ['일반 일정 삭제', 'deleteEvent', useDeleteSchedule],
  ['세션 삭제', 'deleteSession', useDeleteSession],
  ['세션 그룹 삭제', 'deleteSessionGroup', useDeleteSessionGroup],
];

async function renderWhileRequesting(apiName: ApiName, useRequest: UseRequest) {
  let finish = () => {};
  const response = new Promise<void>((resolve) => {
    finish = resolve;
  });
  jest.spyOn(adminScheduleApi, apiName).mockReturnValue(response as never);

  const view = renderHook(() => ({ isInPage: useIsScheduleFormInPage(), request: useRequest() }), {
    wrapper: createWrapper(createQueryClient()),
  });
  act(() => view.result.current.request.mutate({} as never));
  await waitFor(() => expect(view.result.current.request.isPending).toBe(true));

  return { ...view, finish };
}

describe('useIsScheduleFormInPage', () => {
  beforeEach(() => {
    mockIsTablet = false;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(SAVES)('%s 중에는 전환을 미루고, 끝나면 전환한다', async (_, apiName, useRequest) => {
    const { result, rerender, finish } = await renderWhileRequesting(apiName, useRequest);

    mockIsTablet = true;
    rerender();
    expect(result.current.isInPage).toBe(true);

    finish();
    await waitFor(() => expect(result.current.isInPage).toBe(false));
  });

  it.each(DELETES)('%s 중에도 바로 전환한다', async (_, apiName, useRequest) => {
    const { result, rerender, finish } = await renderWhileRequesting(apiName, useRequest);

    mockIsTablet = true;
    rerender();
    expect(result.current.request.isPending).toBe(true);
    expect(result.current.isInPage).toBe(false);

    finish();
    await waitFor(() => expect(result.current.request.isPending).toBe(false));
  });
});
