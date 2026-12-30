import { act, renderHook } from '@testing-library/react';
import { adminAttendanceApi } from '@/lib/apis/adminAttendance';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { useUpdateAttendanceStatus } from '@/hooks/queries/admin/useAdminAttendanceQueries';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/apis/adminAttendance', () => ({
  adminAttendanceApi: { updateAttendanceStatus: jest.fn() },
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({ toastSuccess: jest.fn(), toastError: jest.fn() }));

describe('useUpdateAttendanceStatus', () => {
  it('저장에 성공하면 해당 세션의 일정 상세만 무효화한다', async () => {
    jest.mocked(adminAttendanceApi.updateAttendanceStatus).mockResolvedValue({} as never);
    const qc = createQueryClient();
    const detailKey = adminQueryKeys.scheduleDetail('club-1', 'SESSION', 10);
    const otherDetailKey = adminQueryKeys.scheduleDetail('club-1', 'SESSION', 11);
    qc.setQueryData(detailKey, { totalAttendees: 1 });
    qc.setQueryData(otherDetailKey, { totalAttendees: 1 });

    const { result } = renderHook(() => useUpdateAttendanceStatus(10), {
      wrapper: createWrapper(qc),
    });
    await act(async () => {
      await result.current.mutateAsync([{ id: 1, status: 'ATTEND' }]);
    });

    expect(qc.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(qc.getQueryState(otherDetailKey)?.isInvalidated).toBe(false);
  });
});
