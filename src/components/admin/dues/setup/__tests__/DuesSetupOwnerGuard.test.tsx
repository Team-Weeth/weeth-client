import { render, screen } from '@testing-library/react';
import { useParams, usePathname, useRouter } from 'next/navigation';

import { DuesSetupOwnerGuard } from '@/components/admin/dues/setup/DuesSetupOwnerGuard';
import { useDuesSetupStore } from '@/stores/useDuesSetupStore';
import { useUserStore } from '@/stores/useUserStore';

const saved = { ownerKey: '1:club-1', cardinalNumber: 7, accountNumber: '123456' };

function renderStep({ userId = 1, clubId = 'club-1', step = 4 } = {}) {
  useUserStore.setState({ id: userId });
  jest.mocked(useParams).mockReturnValue({ clubId });
  jest.mocked(usePathname).mockReturnValue(`/${clubId}/admin/dues/setup/${step}`);
  render(<DuesSetupOwnerGuard>입력 화면</DuesSetupOwnerGuard>);
}

describe('DuesSetupOwnerGuard', () => {
  beforeEach(() => {
    jest.mocked(useRouter().replace).mockClear();
    useDuesSetupStore.setState({ ...useDuesSetupStore.getInitialState(), ...saved });
  });

  it('같은 계정과 동아리면 입력값을 유지한다', () => {
    renderStep();

    expect(screen.getByText('입력 화면')).toBeInTheDocument();
    expect(useDuesSetupStore.getState()).toMatchObject(saved);
    expect(useRouter().replace).not.toHaveBeenCalled();
  });

  it.each([
    ['다른 계정', { userId: 2 }, '2:club-1', '/club-1/admin/dues/setup/1'],
    ['다른 동아리', { clubId: 'club-2' }, '1:club-2', '/club-2/admin/dues/setup/1'],
  ])('%s이면 입력값을 비우고 1단계로 보낸다', (_, options, ownerKey, path) => {
    renderStep(options);

    expect(useDuesSetupStore.getState()).toMatchObject({
      ownerKey,
      cardinalNumber: 0,
      accountNumber: '',
    });
    expect(useRouter().replace).toHaveBeenCalledWith(path);
  });

  it('1단계에서는 이동 없이 비우고 신규 진입 표시를 유지한다', () => {
    useDuesSetupStore.setState({ isFreshEntry: true });

    renderStep({ userId: 2, step: 1 });

    expect(useDuesSetupStore.getState()).toMatchObject({ accountNumber: '', isFreshEntry: true });
    expect(useRouter().replace).not.toHaveBeenCalled();
    expect(screen.getByText('입력 화면')).toBeInTheDocument();
  });
});
