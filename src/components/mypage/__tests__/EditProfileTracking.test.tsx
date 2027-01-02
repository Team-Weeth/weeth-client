import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useParams, useSearchParams } from 'next/navigation';
import { EditProfileModal } from '@/components/mypage/EditProfileModal';
import { EditProfilePageContent } from '@/components/mypage/EditProfilePageContent';
import { trackGA } from '@/lib/analytics/ga';
import { toastError, toastSuccess } from '@/stores/useToastStore';
import type { MyPageUsingProfile } from '@/types/mypage';

const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockDetail = { data: undefined as MyPageUsingProfile | undefined, isPending: false };

jest.mock('@/hooks/mutations/mypage/useMultiProfileMutations', () => ({
  useUpdateMultiProfileMutation: () => ({ mutateAsync: mockUpdate, isPending: false }),
  useDeleteMultiProfileMutation: () => ({ mutateAsync: mockDelete, isPending: false }),
  useDeleteMultiProfileProfileImageMutation: () => ({ mutateAsync: jest.fn() }),
  useDeleteMultiProfileHeaderImageMutation: () => ({ mutateAsync: jest.fn() }),
}));
jest.mock('@/hooks/queries/mypage/useMyPageQueries', () => ({
  useMyProfileDetailQuery: () => mockDetail,
}));
jest.mock('@/stores/useToastStore', () => ({ toastSuccess: jest.fn(), toastError: jest.fn() }));
jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const PROFILE: MyPageUsingProfile = {
  profileId: 7,
  name: '위드',
  bio: null,
  profileImageUrl: null,
  headerImageUrl: null,
  clubs: [],
};

function ModalHost() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        열기
      </button>
      <EditProfileModal open={open} clubId="club-1" profile={PROFILE} onOpenChange={setOpen} />
    </>
  );
}

async function setupModal() {
  const user = userEvent.setup();
  const view = render(<ModalHost />);
  expect(trackGA).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '열기' }));
  return { user, ...view };
}

function setupPage() {
  const user = userEvent.setup();
  return { user, ...render(<EditProfilePageContent />) };
}

function createDeferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function getEvents(name: string) {
  return jest
    .mocked(trackGA)
    .mock.calls.filter(([eventName]) => eventName === name)
    .map(([, params]) => params);
}

const SCREENS = [
  ['profile_modal', setupModal],
  ['profile_page', async () => setupPage()],
] as const;

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdate.mockReset().mockResolvedValue(undefined);
  mockDelete.mockReset().mockResolvedValue(undefined);
  mockDetail.data = PROFILE;
  jest.mocked(useParams).mockReturnValue({ clubId: 'club-1', profileId: '7' });
  jest
    .mocked(useSearchParams)
    .mockReturnValue(new URLSearchParams('from=profile_management') as never);
});

describe.each(SCREENS)('%s 이벤트', (screenName, setup) => {
  const context = { club_id: 'club-1', screen: screenName };

  it('열리면 open을 한 번 남긴다', async () => {
    const { user } = await setup();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');

    expect(getEvents('profile_edit_open')).toEqual([
      {
        ...context,
        entry_point: 'profile_management',
        personal_info_incomplete: null,
        empty_required_count: 0,
      },
    ]);
  });

  it('저장하면 save만 남기고 exit는 남기지 않는다', async () => {
    const { user, unmount } = await setup();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
    await user.click(screen.getByRole('button', { name: '완료' }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    unmount();

    expect(getEvents('profile_edit_save')).toEqual([
      { ...context, profile_changed: true, personal_info_changed: false, bio_added: true },
    ]);
    expect(getEvents('profile_edit_exit')).toEqual([]);
  });

  it('저장에 실패하고 나가면 exit만 남긴다', async () => {
    mockUpdate.mockRejectedValue(new Error('network'));
    const { user, unmount } = await setup();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
    await user.click(screen.getByRole('button', { name: '완료' }));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(getEvents('profile_edit_exit')).toEqual([]);
    unmount();

    expect(getEvents('profile_edit_save')).toEqual([]);
    expect(getEvents('profile_edit_exit')).toHaveLength(1);
  });

  it.each([true, false])('취소하면 고치던 중이었는지를 담아 exit를 남긴다 (%p)', async (edits) => {
    const { user, unmount } = await setup();
    if (edits) await user.clear(screen.getByRole('textbox', { name: '이름' }));
    await user.click(screen.getByRole('button', { name: '취소' }));
    unmount();

    expect(getEvents('profile_edit_exit')).toEqual([
      { ...context, was_editing: edits, empty_required_count: edits ? 1 : 0 },
    ]);
  });

  it('탭을 닫으면 exit를 한 번만 남긴다', async () => {
    const { unmount } = await setup();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    unmount();

    expect(getEvents('profile_edit_exit')).toHaveLength(1);
  });

  it.each([
    ['성공', 1, 0],
    ['실패', 0, 1],
  ])('저장 중에 닫으면 결과(%s)에 따라 하나만 남긴다', async (outcome, saves, exits) => {
    const request = createDeferred();
    mockUpdate.mockReturnValue(request.promise);
    const { user, unmount } = await setup();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
    await user.click(screen.getByRole('button', { name: '완료' }));
    await user.click(screen.getByRole('button', { name: '취소' }));
    unmount();
    expect(getEvents('profile_edit_exit')).toEqual([]);

    await act(async () => {
      if (outcome === '성공') request.resolve();
      else request.reject(new Error('network'));
    });

    expect(getEvents('profile_edit_save')).toHaveLength(saves);
    expect(getEvents('profile_edit_exit')).toHaveLength(exits);
  });

  it('삭제가 끝나기 전에 화면이 사라져도 삭제에 성공하면 exit를 남기지 않는다', async () => {
    const request = createDeferred();
    mockDelete.mockReturnValue(request.promise);
    const { user, unmount } = await setup();
    await user.click(screen.getByRole('button', { name: '프로필 삭제하기' }));
    await user.click(screen.getByRole('button', { name: '삭제' }));
    unmount();
    await act(async () => request.resolve());

    expect(getEvents('profile_edit_exit')).toEqual([]);
  });

  it('프로필을 삭제하면 exit를 남기지 않는다', async () => {
    const { user, unmount } = await setup();
    await user.click(screen.getByRole('button', { name: '프로필 삭제하기' }));
    await user.click(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('프로필이 삭제되었습니다.'));
    unmount();

    expect(getEvents('profile_edit_exit')).toEqual([]);
  });
});

describe('프로필 수정 모달', () => {
  it('ESC로 닫으면 exit를 남기고, 다시 열면 open을 새로 남긴다', async () => {
    const { user } = await setupModal();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
    await user.keyboard('{Escape}');

    expect(getEvents('profile_edit_exit')).toEqual([
      expect.objectContaining({ was_editing: true }),
    ]);

    await user.click(screen.getByRole('button', { name: '열기' }));
    await user.keyboard('{Escape}');

    expect(getEvents('profile_edit_open')).toHaveLength(2);
    expect(getEvents('profile_edit_exit')[1]).toMatchObject({ was_editing: false });
  });

  it('삭제 확인을 취소하면 그때 exit를 남긴다', async () => {
    const { user } = await setupModal();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
    await user.click(screen.getByRole('button', { name: '프로필 삭제하기' }));
    expect(getEvents('profile_edit_exit')).toEqual([]);
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(getEvents('profile_edit_open')).toHaveLength(1);
    expect(getEvents('profile_edit_exit')).toEqual([
      expect.objectContaining({ was_editing: true }),
    ]);
  });

  it('삭제에 실패하면 exit를 남긴다', async () => {
    mockDelete.mockRejectedValue(new Error('network'));
    const { user } = await setupModal();
    await user.click(screen.getByRole('button', { name: '프로필 삭제하기' }));
    await user.click(screen.getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(getEvents('profile_edit_exit')).toHaveLength(1));
  });
});

describe('프로필 수정 페이지', () => {
  it('프로필을 불러오기 전에는 이벤트를 남기지 않는다', () => {
    mockDetail.data = undefined;
    const { unmount, rerender } = setupPage();
    expect(trackGA).not.toHaveBeenCalled();

    mockDetail.data = PROFILE;
    rerender(<EditProfilePageContent />);
    expect(getEvents('profile_edit_open')).toHaveLength(1);
    unmount();
  });
});
