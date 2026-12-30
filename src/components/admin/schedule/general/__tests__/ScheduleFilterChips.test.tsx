import { render, screen } from '@testing-library/react';
import { ScheduleFilterChips } from '@/components/admin/schedule/general/ScheduleFilterChips';

function renderChips({ isPending = false, isError = false } = {}) {
  render(
    <ScheduleFilterChips
      totalCount={3}
      eventCount={2}
      sessionCount={1}
      isPending={isPending}
      isError={isError}
      activeFilter="all"
      onFilterChange={jest.fn()}
    />,
  );
}

describe('ScheduleFilterChips', () => {
  it('유형별 일정 개수를 표시한다', () => {
    renderChips();

    for (const name of ['전체 3', '일반 일정 2', '세션 1']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it.each([
    ['조회 중', { isPending: true }],
    ['조회 실패', { isError: true }],
  ])('%s에는 개수를 표시하지 않는다', (_, state) => {
    renderChips(state);

    for (const name of ['전체', '일반 일정', '세션']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});
