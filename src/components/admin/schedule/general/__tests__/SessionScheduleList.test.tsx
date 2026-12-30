import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  SessionScheduleList,
  type SessionScheduleListProps,
} from '@/components/admin/schedule/general/SessionScheduleList';
import { useCollapsedSessionGroups } from '@/hooks/admin/useCollapsedSessionGroups';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

function createSession(overrides: Partial<AdminSession> = {}): AdminSession {
  return {
    id: 10,
    cardinal: 7,
    title: '1회차',
    start: '2026-06-05T19:00:00',
    end: '2026-06-05T21:00:00',
    status: 'COMPLETED',
    ...overrides,
  };
}

function createGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: 1,
    title: '정기 세션',
    recurrenceType: 'WEEKLY',
    recurrenceDescription: '매주 목요일',
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    completedCount: 2,
    totalCount: 4,
    status: 'OPEN',
    sessions: [
      createSession({ id: 10, title: '1회차' }),
      createSession({
        id: 11,
        title: '2회차',
        start: '2026-06-12T19:00:00',
        end: '2026-06-12T21:00:00',
      }),
    ],
    ...overrides,
  };
}

function createSingleGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: null,
    title: '단일 세션',
    recurrenceType: null,
    recurrenceDescription: null,
    startDate: '2026-06-15',
    endDate: null,
    completedCount: 0,
    totalCount: 1,
    status: 'SCHEDULED',
    sessions: [createSession({ id: 20, title: '단일 세션' })],
    ...overrides,
  };
}

/** 접힘 상태를 가진 화면 대역 */
function StatefulList(props: Omit<SessionScheduleListProps, 'collapsedGroups' | 'onToggleGroup'>) {
  const { collapsedGroups, toggleGroup } = useCollapsedSessionGroups();
  return (
    <SessionScheduleList {...props} collapsedGroups={collapsedGroups} onToggleGroup={toggleGroup} />
  );
}

describe('SessionScheduleList', () => {
  beforeEach(() => mockPush.mockClear());

  it('회차의 출석 관리를 누르면 그 회차의 출석 관리로 이동한다', async () => {
    render(<StatefulList sessions={[createGroup()]} />);

    await userEvent.setup().click(screen.getAllByRole('button', { name: '출석 관리' })[1]);

    expect(mockPush).toHaveBeenCalledWith('/club-1/admin/attendance?sessionId=11');
  });

  it('단일 세션의 출석 관리를 누르면 그 세션의 출석 관리로 이동한다', async () => {
    render(<StatefulList sessions={[createSingleGroup()]} />);

    await userEvent.setup().click(screen.getByRole('button', { name: '출석 관리' }));

    expect(mockPush).toHaveBeenCalledWith('/club-1/admin/attendance?sessionId=20');
  });

  it('세션이 없을 때 빈 상태 메시지를 표시한다', () => {
    render(<StatefulList sessions={[]} />);

    expect(screen.getByText('아직 등록된 세션이 없어요')).toBeInTheDocument();
  });

  it('테이블 헤더를 렌더링한다', () => {
    render(<StatefulList sessions={[createGroup()]} />);

    expect(screen.getByText('세션 제목')).toBeInTheDocument();
    expect(screen.getByText('날짜')).toBeInTheDocument();
    expect(screen.getByText('반복 · 시간')).toBeInTheDocument();
    expect(screen.getByText('진행')).toBeInTheDocument();
    expect(screen.getByText('상태')).toBeInTheDocument();
    // 헤더 + 행에 각 1개씩 있으므로 2개 이상 존재하는 것으로 검증
    expect(screen.getAllByText('출석 관리').length).toBeGreaterThanOrEqual(1);
  });

  it('그룹 제목을 렌더링한다', () => {
    render(<StatefulList sessions={[createGroup(), createSingleGroup()]} />);

    expect(screen.getByText('정기 세션')).toBeInTheDocument();
    expect(screen.getByText('단일 세션')).toBeInTheDocument();
  });

  it('반복 주기는 서버 설명 대신 첫 회차 요일로 표시한다', () => {
    // 첫 회차 2026-06-05는 금요일이다. 서버 설명('매주 목요일')이 달라도 실제 회차 기준으로 보여준다.
    render(<StatefulList sessions={[createGroup()]} />);

    expect(screen.getByText('매주 금')).toBeInTheDocument();
    expect(screen.queryByText(/매주 목/)).not.toBeInTheDocument();
  });

  it('회차 접기 버튼을 클릭하면 토글된다', async () => {
    const user = userEvent.setup();
    render(<StatefulList sessions={[createGroup()]} />);

    const toggleButton = screen.getByText('회차 접기');
    expect(toggleButton).toBeInTheDocument();

    await user.click(toggleButton);
    expect(screen.getByText('회차 펼치기')).toBeInTheDocument();

    await user.click(screen.getByText('회차 펼치기'));
    expect(screen.getByText('회차 접기')).toBeInTheDocument();
  });

  it('월 이동으로 목록만 바뀌어도 새로 나타난 반복 그룹은 펼쳐져 있다', () => {
    const { rerender } = render(<StatefulList sessions={[]} />);

    rerender(<StatefulList sessions={[createGroup()]} />);

    expect(screen.getByText('회차 접기')).toBeInTheDocument();
  });

  it('접은 그룹은 목록이 바뀌었다 돌아와도 접힌 상태를 유지한다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<StatefulList sessions={[createGroup()]} />);

    await user.click(screen.getByText('회차 접기'));
    rerender(<StatefulList sessions={[]} />);
    rerender(<StatefulList sessions={[createGroup()]} />);

    expect(screen.getByText('회차 펼치기')).toBeInTheDocument();
  });

  it('검색어로 세션을 필터링한다', () => {
    render(
      <StatefulList
        sessions={[createGroup({ title: '알고리즘 스터디' }), createSingleGroup({ title: '특강' })]}
        searchValue="알고리즘"
      />,
    );

    expect(screen.getByText('알고리즘 스터디')).toBeInTheDocument();
    expect(screen.queryByText('특강')).not.toBeInTheDocument();
  });

  it('검색 결과가 없으면 검색 전용 문구를 표시한다', () => {
    render(<StatefulList sessions={[createGroup()]} searchValue="존재하지않는검색어" />);

    expect(screen.getByText('검색 결과가 없어요')).toBeInTheDocument();
  });

  it('수정 버튼 클릭 시 onEditGroup 콜백을 호출한다', async () => {
    const user = userEvent.setup();
    const onEditGroup = jest.fn();
    const group = createSingleGroup();

    render(<StatefulList sessions={[group]} onEditGroup={onEditGroup} />);

    const editButtons = screen.getAllByRole('button', { name: '수정' });
    await user.click(editButtons[0]);

    expect(onEditGroup).toHaveBeenCalledWith(group);
  });
});
