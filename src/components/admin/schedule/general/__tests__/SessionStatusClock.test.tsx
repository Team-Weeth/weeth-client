import { act, render, screen } from '@testing-library/react';
import { MobileSessionGroupCard } from '@/components/admin/schedule/general/MobileSessionGroupCard';
import { SessionScheduleList } from '@/components/admin/schedule/general/SessionScheduleList';
import type { AdminSessionGroup } from '@/types/admin/session';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

const setNow = (kst: string) => jest.setSystemTime(new Date(`${kst}+09:00`));

// 오늘 20:00 회차와 다음 주 회차가 있는 반복 세션
const GROUP = {
  groupId: 1,
  title: '정기 세션',
  recurrenceType: 'WEEKLY',
  recurrenceDescription: null,
  startDate: '2026-11-28',
  endDate: '2026-12-05',
  completedCount: 0,
  totalCount: 2,
  status: 'OPEN',
  sessions: ['2026-11-28', '2026-12-05'].map((date, index) => ({
    id: index + 1,
    cardinal: 7,
    title: `${index + 1}회차`,
    start: `${date}T20:00:00`,
    end: `${date}T21:00:00`,
    status: 'OPEN',
  })),
} as AdminSessionGroup;

const VIEWS = [
  [
    'PC 표',
    <SessionScheduleList
      key="pc"
      sessions={[GROUP]}
      collapsedGroups={new Set()}
      onToggleGroup={jest.fn()}
    />,
  ],
  ['모바일 카드', <MobileSessionGroupCard key="mo" group={GROUP} expanded onToggle={jest.fn()} />],
] as const;

/** 묶음, 1회차, 2회차 순서의 상태 */
function getStatuses() {
  return screen.getAllByText(/^(예정|진행 중|종료)$/).map((tag) => tag.textContent);
}

describe('세션 상태의 시각 경과 반영', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each(VIEWS)('%s: 열어 둔 채 시작·종료 시각이 지나면 상태가 바뀐다', (_, view) => {
    setNow('2026-11-28T19:59:30');
    render(view);
    expect(getStatuses()).toEqual(['예정', '예정', '예정']);

    act(() => jest.advanceTimersByTime(30_000));
    expect(getStatuses()).toEqual(['진행 중', '진행 중', '예정']);

    act(() => jest.advanceTimersByTime(60 * 60_000));
    expect(getStatuses()).toEqual(['진행 중', '종료', '예정']);
  });

  it('백그라운드에서 돌아오면 타이머를 기다리지 않고 갱신한다', () => {
    setNow('2026-11-28T19:00:00');
    render(VIEWS[0][1]);

    setNow('2026-11-28T20:10:00');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(getStatuses()).toEqual(['진행 중', '진행 중', '예정']);
  });

  it('목록이 사라지면 타이머를 정리한다', () => {
    const { unmount } = render(VIEWS[0][1]);
    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });
});
