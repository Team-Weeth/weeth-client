import { renderHook, waitFor } from '@testing-library/react';
import {
  useAdminCalendarSchedules,
  useAdminMonthlySchedules,
} from '@/hooks/queries/admin/useAdminScheduleQueries';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/apis/adminSchedule', () => ({
  adminScheduleApi: { getMonthlySchedules: jest.fn() },
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

it('같은 월에서 전체 → 기수 → 다른 기수로 변경하면 별도로 조회하고 캐시한다', async () => {
  const getMonthlySchedules = adminScheduleApi.getMonthlySchedules as jest.Mock;
  getMonthlySchedules.mockImplementation(async (_club, _start, _end, cardinal) => ({
    data: {
      data: {
        eventCount: 1,
        sessionGroupCount: 0,
        schedules: [{ id: cardinal ?? 100, title: cardinal ? `${cardinal}기 일정` : '전체 일정' }],
      },
    },
  }));
  const { result, rerender } = renderHook(
    ({ cardinal }: { cardinal: number | undefined }) => useAdminMonthlySchedules(2026, 9, cardinal),
    {
      initialProps: { cardinal: undefined as number | undefined },
      wrapper: createWrapper(createQueryClient()),
    },
  );

  for (const cardinal of [undefined, 7, 8]) {
    rerender({ cardinal });
    await waitFor(() => expect(result.current.data?.schedules[0]?.id).toBe(cardinal ?? 100));
    expect(getMonthlySchedules).toHaveBeenLastCalledWith(
      'club-1',
      '2026-09-01T00:00:00',
      '2026-09-30T23:59:59',
      cardinal,
    );
  }
  expect(getMonthlySchedules).toHaveBeenCalledTimes(3);

  rerender({ cardinal: 7 });
  await waitFor(() => expect(result.current.data?.schedules[0]?.id).toBe(7));
  rerender({ cardinal: undefined });
  await waitFor(() => expect(result.current.data?.schedules[0]?.id).toBe(100));
  expect(getMonthlySchedules).toHaveBeenCalledTimes(3);
});

it('같은 달의 달력용 조회는 그리드 6주 범위로, 월간 목록과 캐시를 나눠 조회한다', async () => {
  const getMonthlySchedules = adminScheduleApi.getMonthlySchedules as jest.Mock;
  getMonthlySchedules.mockReset().mockImplementation(async (_club, start) => ({
    data: { data: { eventCount: 1, sessionGroupCount: 0, schedules: [{ id: 1, title: start }] } },
  }));
  const { result } = renderHook(
    () => ({
      monthly: useAdminMonthlySchedules(2026, 9),
      calendar: useAdminCalendarSchedules(2026, 9),
    }),
    { wrapper: createWrapper(createQueryClient()) },
  );

  await waitFor(() => {
    expect(result.current.monthly.data?.schedules[0]?.title).toBe('2026-09-01T00:00:00');
    expect(result.current.calendar.data?.schedules[0]?.title).toBe('2026-08-30T00:00:00');
  });
  expect(getMonthlySchedules).toHaveBeenCalledWith(
    'club-1',
    '2026-08-30T00:00:00',
    '2026-10-10T23:59:59',
    undefined,
  );
});
