import { render, screen } from '@testing-library/react';
import { MemberTopBar } from '@/components/admin/member/MemberTopBar';

jest.mock('@/components/admin/member/modal/ChangeCardinalsModal', () => ({
  ChangeCardinalsModal: ({ children }: { children: React.ReactNode }) => children,
}));

const CHANGE_LABELS = ['운영진으로 변경', '포지션 변경', '기수 변경'];

function renderTopBar(targetBanAction: 'ban' | 'restore' | null) {
  render(
    <MemberTopBar
      selectedCount={2}
      targetRole="ADMIN"
      targetBanAction={targetBanAction}
      onBack={jest.fn()}
      onChangeRole={jest.fn()}
      onChangePosition={jest.fn()}
      onChangeCardinals={jest.fn()}
      onBan={targetBanAction === 'ban' ? jest.fn() : undefined}
      onRestore={targetBanAction === 'restore' ? jest.fn() : undefined}
    />,
  );
}

// 등장 애니메이션 전에는 바가 aria-hidden이라 hidden 요소까지 조회
const getButton = (name: string) => screen.getByRole('button', { name, hidden: true });

it('추방되지 않은 멤버만 선택하면 변경 버튼을 쓸 수 있다', () => {
  renderTopBar('ban');

  for (const name of [...CHANGE_LABELS, '유저 추방']) expect(getButton(name)).toBeEnabled();
});

it('추방된 멤버만 선택하면 유저 복구만 쓸 수 있다', () => {
  renderTopBar('restore');

  for (const name of CHANGE_LABELS) expect(getButton(name)).toBeDisabled();
  expect(getButton('유저 복구')).toBeEnabled();
});

it('추방된 멤버가 섞여 있으면 변경 버튼을 모두 비활성화한다', () => {
  renderTopBar(null);

  for (const name of [...CHANGE_LABELS, '유저 추방']) expect(getButton(name)).toBeDisabled();
});
