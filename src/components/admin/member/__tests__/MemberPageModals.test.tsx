import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberPageModals } from '@/components/admin/member/MemberPageModals';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { useIsMobile } from '@/hooks/useIsMobile';
import type { Member } from '@/types/admin/member';

// jsdom에 없는 API. vaul 시트가 누르는 순간 호출
HTMLElement.prototype.setPointerCapture = jest.fn();
HTMLElement.prototype.releasePointerCapture = jest.fn();

const mockUpdatePosition = jest.fn();
jest.mock('@/hooks/useIsMobile', () => ({ useIsMobile: jest.fn() }));
jest.mock('@/hooks/mutations/admin/useAdminPositionMutations', () => ({
  useUpdateMemberPosition: () => ({ mutate: mockUpdatePosition }),
}));
jest.mock('@/hooks/queries', () => ({
  useCardinals: () => ({
    data: [
      { id: 101, cardinalNumber: 12 },
      { id: 102, cardinalNumber: 13 },
    ],
  }),
}));
const POSITIONS = [
  { id: '1', name: '기획', color: 'purple' },
  { id: '2', name: '디자인', color: 'pink' },
] as const;
jest.mock('@/components/admin/member/hooks/usePositionChangeGuard', () => ({
  usePositionChangeGuard: () => ({
    options: POSITIONS,
    ensureOptions: () => true,
    emptyDialogProps: { open: false, onOpenChange: jest.fn(), onGoToSettings: jest.fn() },
  }),
}));

const MEMBER: Member = {
  id: '1',
  clubMemberId: 7,
  name: '김위드',
  email: '',
  department: '',
  cardinal: '12',
  phone: '',
  studentId: '',
  position: '운영진',
  positionOption: POSITIONS[1],
  memberRole: 'ADMIN',
  attendance: 0,
  absence: 0,
  attendanceRate: 0,
  penaltyCount: 0,
  status: 'ACTIVE',
  profileImageUrl: null,
  bio: null,
  joinedAt: null,
};

function renderModals({
  isMobile = false,
  initialMember = MEMBER,
}: { isMobile?: boolean; initialMember?: Member } = {}) {
  jest.mocked(useIsMobile).mockReturnValue(isMobile);
  const handlers = {
    onBan: jest.fn(),
    onRestore: jest.fn(),
    onChangeRole: jest.fn(),
    onTransferLead: jest.fn(),
    onConfirmForceChange: jest.fn(),
  };
  let finishCardinals = () => {};
  const onChangeCardinals = jest.fn(
    () => new Promise<void>((resolve) => (finishCardinals = resolve)),
  );

  function Harness() {
    const [member, setMember] = useState<Member | null>(initialMember);
    return (
      <TooltipProvider>
        <MemberPageModals
          detailMember={member}
          forceConfirm={null}
          isLead={false}
          onCloseDetail={() => setMember(null)}
          onCloseForceConfirm={jest.fn()}
          onChangeCardinals={onChangeCardinals}
          {...handlers}
        />
      </TooltipProvider>
    );
  }
  render(<Harness />);
  return {
    ...handlers,
    onChangeCardinals,
    finishCardinals: () => finishCardinals(),
    user: userEvent.setup(),
  };
}

const findDetail = () => screen.findByRole('dialog', { name: '멤버 상세' });

describe.each([
  ['PC', false],
  ['모바일', true],
])('MemberPageModals — %s', (_, isMobile) => {
  it.each(['부원으로 변경', '유저 추방', '포지션 변경', '기수 변경'])(
    '%s을 취소하면 멤버 상세로 돌아온다',
    async (name) => {
      const { user, onChangeRole, onBan } = renderModals({ isMobile });
      await findDetail();

      await user.click(screen.getByRole('button', { name }));
      await user.click(await screen.findByRole('button', { name: '취소' }));

      expect(await findDetail()).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '취소' })).not.toBeInTheDocument();
      expect(onChangeRole).not.toHaveBeenCalled();
      expect(onBan).not.toHaveBeenCalled();
    },
  );

  it('유저 추방을 변경 버튼 중 맨 뒤에 두고, 확인 모달에서 복구할 수 있다고 안내한다', async () => {
    const { user, onBan } = renderModals({ isMobile });
    await findDetail();

    const labels = screen.getAllByRole('button').map((button) => button.textContent);
    expect(labels.indexOf('기수 변경')).toBe(labels.indexOf('포지션 변경') + 1);
    expect(labels.indexOf('유저 추방')).toBe(labels.indexOf('기수 변경') + 1);

    await user.click(screen.getByRole('button', { name: '유저 추방' }));
    expect(
      await screen.findByText("추방한 뒤에도 '유저 복구'로 되돌릴 수 있어요."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '추방' }));

    expect(onBan).toHaveBeenCalledWith([7]);
  });

  it('추방된 멤버는 유저 복구만 할 수 있다', async () => {
    renderModals({ isMobile, initialMember: { ...MEMBER, status: 'BANNED' } });
    await findDetail();

    for (const name of ['부원으로 변경', '포지션 변경', '기수 변경']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: '유저 복구' })).toBeEnabled();
  });

  it('지금 포지션을 선택된 상태로 보여주고, 저장하면 멤버 상세로 돌아온다', async () => {
    const { user } = renderModals({ isMobile });
    await user.click(await screen.findByRole('button', { name: '포지션 변경' }));

    expect(await screen.findByRole('button', { name: '디자인' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: '기획' }));
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(mockUpdatePosition).toHaveBeenCalledWith({ clubMemberId: 7, option: POSITIONS[0] });
    expect(await findDetail()).toBeInTheDocument();
  });

  it('기수를 저장하면 응답을 받은 뒤 멤버 상세로 돌아온다', async () => {
    const { user, onChangeCardinals, finishCardinals } = renderModals({ isMobile });
    await user.click(await screen.findByRole('button', { name: '기수 변경' }));
    await user.click(await screen.findByRole('button', { name: '13기' }));
    await user.click(screen.getByRole('button', { name: /저장/ }));

    expect(onChangeCardinals).toHaveBeenCalledWith([7], [101, 102]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    finishCardinals();
    expect(await findDetail()).toBeInTheDocument();
  });

  it('권한 변경을 확인하면 요청하고 멤버 상세로 돌아온다', async () => {
    const { user, onChangeRole } = renderModals({ isMobile });
    await user.click(await screen.findByRole('button', { name: '부원으로 변경' }));
    await user.click(await screen.findByRole('button', { name: '확인' }));

    expect(onChangeRole).toHaveBeenCalledWith([7], 'USER');
    expect(await findDetail()).toBeInTheDocument();
  });
});
