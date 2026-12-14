import { render, screen } from '@testing-library/react';
import { SchedulePageContent } from '@/components/admin/schedule/general/SchedulePageContent';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';

const SCHEDULES: Schedule[] = [
  {
    id: 1,
    title: '정기 회의',
    type: 'EVENT',
    start: '2026-06-01T10:00:00',
    end: '2026-06-01T12:00:00',
    location: '회의실 A',
    cardinal: 7,
  },
  {
    id: 1,
    title: '1주차 세션',
    type: 'SESSION',
    start: '2026-06-03T18:00:00',
    end: '2026-06-03T20:00:00',
    location: '공학관',
    cardinal: 7,
  },
];

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/hooks', () => ({
  useCardinalSelector: () => ({
    cardinals: [],
    selectedCardinalId: null,
    setSelectedCardinalId: jest.fn(),
    activeCardinal: null,
    latestCardinal: null,
  }),
  useMonthNavigator: () => ({ year: 2026, month: 6, prev: jest.fn(), next: jest.fn() }),
}));
jest.mock('@/hooks/admin', () => ({
  useSessionMutations: () => ({ submitCreate: jest.fn(), forceConfirmDialog: null }),
}));
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useAdminMonthlySchedules: () => ({ data: { schedules: SCHEDULES }, isLoading: false }),
  useDeleteSchedule: () => ({ mutate: jest.fn() }),
}));

describe('SchedulePageContent', () => {
  it('[전체 일정] 목록은 통합 응답 중 일반 일정만 표시한다', () => {
    render(<SchedulePageContent />, { wrapper: createWrapper(createQueryClient()) });

    expect(screen.getByText('정기 회의')).toBeInTheDocument();
    expect(screen.queryByText('1주차 세션')).not.toBeInTheDocument();
  });
});
