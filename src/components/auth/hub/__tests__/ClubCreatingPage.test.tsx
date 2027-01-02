import { render, waitFor } from '@testing-library/react';
import { ClubCreatingPage } from '@/components/auth/hub/ClubCreatingPage';
import { createClubAction } from '@/lib/actions/club';
import { trackClubCreate } from '@/lib/analytics/authEvents';
import { useCreateClubDraftStore } from '@/stores';

jest.mock('@/lib/actions/club', () => ({ createClubAction: jest.fn() }));
jest.mock('@/lib/analytics/authEvents', () => ({ trackClubCreate: jest.fn() }));
jest.mock('@/hooks/useProgressAnimation', () => ({ useProgressAnimation: () => 80 }));

beforeEach(() => {
  jest.clearAllMocks();
  useCreateClubDraftStore.setState({
    school: '가천대학교',
    name: '위드',
    contactType: 'EMAIL',
  } as never);
});

describe('ClubCreatingPage 생성 이벤트', () => {
  it('동아리 생성에 성공하면 한 번 보낸다', async () => {
    jest.mocked(createClubAction).mockResolvedValue({ clubId: 'club-1' } as never);
    render(<ClubCreatingPage />);

    await waitFor(() => expect(trackClubCreate).toHaveBeenCalledWith('club-1'));
    expect(trackClubCreate).toHaveBeenCalledTimes(1);
  });

  it('실패하면 보내지 않는다', async () => {
    jest.mocked(createClubAction).mockResolvedValue({ error: '실패' } as never);
    const onCancel = jest.fn();
    render(<ClubCreatingPage onCancel={onCancel} />);

    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect(trackClubCreate).not.toHaveBeenCalled();
  });
});
