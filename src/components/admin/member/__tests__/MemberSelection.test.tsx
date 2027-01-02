import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberCardList } from '@/components/admin/member/MemberCardList';
import { MemberTable } from '@/components/admin/member/MemberTable';
import { useMemberSelection } from '@/components/admin/member/hooks/useMemberSelection';
import type { Member, MemberStatus } from '@/types/admin/member';

jest.mock('@/hooks/queries/admin/useAdminPositionQueries', () => ({
  useAdminPositionOptions: () => ({ data: [], status: 'success' }),
}));
jest.mock('@/hooks/mutations/admin/useAdminPositionMutations', () => ({
  useUpdateMemberPosition: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/components/admin/member/hooks/useMemberPositionSettingsLink', () => ({
  useMemberPositionSettingsLink: () => jest.fn(),
}));

function createMember(id: number, name: string, status: MemberStatus): Member {
  return {
    id: String(id),
    clubMemberId: id,
    name,
    email: '',
    department: '',
    cardinal: '1',
    phone: '',
    studentId: String(id),
    position: '부원',
    positionOption: null,
    memberRole: 'USER',
    attendance: 0,
    absence: 0,
    attendanceRate: 0,
    penaltyCount: 0,
    status,
    profileImageUrl: null,
    bio: null,
    joinedAt: null,
  };
}

const ACTIVE_1 = createMember(1, '활동일', 'ACTIVE');
const ACTIVE_2 = createMember(2, '활동이', 'ACTIVE');
const BANNED = createMember(3, '추방일', 'BANNED');

const mockToastWarning = jest.fn();
jest.mock('@/stores/useToastStore', () => ({
  toastWarning: (message: string) => mockToastWarning(message),
}));

const onMemberAction = jest.fn();

function Harness({ view, members }: { view: 'table' | 'card'; members: Member[] }) {
  const { selectedIds, selectionBanAction, handleSelectionChange } = useMemberSelection(members);
  const props = {
    members,
    page: 1,
    totalPages: 1,
    onPageChange: jest.fn(),
    selectedIds,
    selectionBanAction,
    onSelectionChange: handleSelectionChange,
    onMemberAction,
  };
  return view === 'table' ? (
    <MemberTable {...props} />
  ) : (
    <MemberCardList {...props} sortBy="cardinal" onToggleSort={jest.fn()} />
  );
}

const checkbox = (member: Member) =>
  screen.getByRole('button', { name: `${member.name} ${member.studentId} 선택` });
const selectAll = () => screen.getByRole('button', { name: '현재 페이지 멤버 전체 선택' });

beforeEach(() => {
  onMemberAction.mockClear();
  mockToastWarning.mockClear();
});

describe.each(['table', 'card'] as const)('멤버 선택 — %s', (view) => {
  it('활동 멤버를 선택하면 추방된 멤버는 선택할 수 없고, 해제하면 다시 선택할 수 있다', async () => {
    const user = userEvent.setup();
    render(<Harness view={view} members={[ACTIVE_1, ACTIVE_2, BANNED]} />);

    await user.click(checkbox(ACTIVE_1));
    expect(checkbox(BANNED)).toHaveAttribute('aria-disabled', 'true');
    expect(checkbox(ACTIVE_2)).not.toHaveAttribute('aria-disabled');

    await user.click(checkbox(ACTIVE_1));
    expect(checkbox(BANNED)).not.toHaveAttribute('aria-disabled');
  });

  it('비활성화된 체크박스를 누르면 이유를 토스트로 안내하고 선택하지 않는다', async () => {
    const user = userEvent.setup();
    render(<Harness view={view} members={[ACTIVE_1, BANNED]} />);

    await user.click(checkbox(ACTIVE_1));
    expect(mockToastWarning).not.toHaveBeenCalled();
    await user.click(checkbox(BANNED));

    expect(mockToastWarning).toHaveBeenCalledWith('추방된 멤버와 함께 선택할 수 없어요');
    expect(checkbox(BANNED)).toHaveAttribute('aria-pressed', 'false');
    expect(onMemberAction).not.toHaveBeenCalled();
  });

  it('추방된 멤버를 선택하면 활동 멤버는 선택할 수 없다', async () => {
    const user = userEvent.setup();
    render(<Harness view={view} members={[ACTIVE_1, ACTIVE_2, BANNED]} />);

    await user.click(checkbox(BANNED));

    expect(checkbox(ACTIVE_1)).toHaveAttribute('aria-disabled', 'true');
    expect(checkbox(BANNED)).not.toHaveAttribute('aria-disabled');
  });

  it('전체 선택은 추방된 멤버를 빼고 선택하고, 다시 누르면 모두 해제한다', async () => {
    const user = userEvent.setup();
    render(<Harness view={view} members={[ACTIVE_1, ACTIVE_2, BANNED]} />);

    await user.click(selectAll());
    expect(selectAll()).toHaveAttribute('aria-pressed', 'true');
    expect(checkbox(ACTIVE_2)).toHaveAttribute('aria-pressed', 'true');
    expect(checkbox(BANNED)).toHaveAttribute('aria-pressed', 'false');

    await user.click(selectAll());
    expect(checkbox(ACTIVE_1)).toHaveAttribute('aria-pressed', 'false');
  });

  it('추방된 멤버만 있으면 전체 선택으로 모두 선택한다', async () => {
    const user = userEvent.setup();
    render(<Harness view={view} members={[BANNED]} />);

    await user.click(selectAll());

    expect(checkbox(BANNED)).toHaveAttribute('aria-pressed', 'true');
  });

  it('다른 페이지로 넘어가도 먼저 선택한 쪽만 선택할 수 있다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness view={view} members={[BANNED]} />);

    await user.click(checkbox(BANNED));
    rerender(<Harness view={view} members={[ACTIVE_1, ACTIVE_2]} />);

    expect(checkbox(ACTIVE_1)).toHaveAttribute('aria-disabled', 'true');
    expect(selectAll()).toHaveAttribute('aria-disabled', 'true');
  });

  it('일괄 추방이 일부만 성공하면 선택된 멤버는 해제할 수 있고 새로 선택할 수는 없다', async () => {
    const user = userEvent.setup();
    const other = createMember(4, '활동삼', 'ACTIVE');
    const { rerender } = render(<Harness view={view} members={[ACTIVE_1, ACTIVE_2, other]} />);
    await user.click(checkbox(ACTIVE_1));
    await user.click(checkbox(ACTIVE_2));

    const banned: Member = { ...ACTIVE_1, status: 'BANNED' };
    rerender(<Harness view={view} members={[banned, ACTIVE_2, other]} />);
    expect(checkbox(other)).toHaveAttribute('aria-disabled', 'true');

    await user.click(checkbox(banned));
    expect(checkbox(banned)).toHaveAttribute('aria-pressed', 'false');
    expect(checkbox(ACTIVE_2)).toHaveAttribute('aria-pressed', 'true');
    expect(checkbox(other)).not.toHaveAttribute('aria-disabled');
  });
});

it('표에서 추방된 멤버의 포지션은 바꿀 수 없다', async () => {
  const user = userEvent.setup();
  render(<Harness view="table" members={[ACTIVE_1, BANNED]} />);

  const banned = screen.getByRole('button', { name: '추방일 포지션: 미지정' });
  expect(banned).toBeDisabled();
  expect(screen.getByRole('button', { name: '활동일 포지션: 미지정' })).toBeEnabled();

  await user.click(banned);
  expect(onMemberAction).not.toHaveBeenCalled();
});
