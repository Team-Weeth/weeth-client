import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter, useSearchParams } from 'next/navigation';
import { EditProfileContent } from '@/components/mypage/edit/EditProfileContent';
import { trackGA } from '@/lib/analytics/ga';
import { toastError, toastSuccess } from '@/stores/useToastStore';
import type { MyPageCurrentProfile, MyPageSummaryUser, MyPageUsingProfile } from '@/types/mypage';

const mockUpdateUser = jest.fn();
const mockUpdateProfile = jest.fn();
const mockQueries = {
  me: undefined as MyPageSummaryUser | undefined,
  currentProfile: null as MyPageCurrentProfile | null,
  profiles: [] as MyPageUsingProfile[],
};

jest.mock('@/hooks/queries/mypage/useMyPageQueries', () => ({
  useMyPageQueries: () => ({
    summaryQuery: { isPending: false },
    me: mockQueries.me,
    currentProfile: mockQueries.currentProfile,
    clubs: [{ id: 'test-club-id', name: '검도부', profileImageUrl: null }],
  }),
  useMyProfilesQuery: () => ({ data: mockQueries.profiles }),
}));

jest.mock('@/hooks/mutations/useUpdateProfileMutation', () => ({
  useUpdateProfileMutation: () => ({ mutateAsync: mockUpdateUser }),
}));

jest.mock('@/hooks/mutations/mypage/useMultiProfileMutations', () => ({
  useUpdateMultiProfileMutation: () => ({ mutateAsync: mockUpdateProfile }),
  useDeleteMultiProfileProfileImageMutation: () => ({ mutateAsync: jest.fn() }),
  useDeleteMultiProfileHeaderImageMutation: () => ({ mutateAsync: jest.fn() }),
}));

jest.mock('@/hooks/useNavigationGuard', () => ({
  useNavigationGuard: () => ({
    open: false,
    onConfirm: jest.fn(),
    onCancel: jest.fn(),
    allowNavigation: jest.fn(),
  }),
}));

jest.mock('@/stores/useToastStore', () => ({
  toastSuccess: jest.fn(),
  toastError: jest.fn(),
}));

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

function createMe(overrides: Partial<MyPageSummaryUser> = {}): MyPageSummaryUser {
  return {
    name: '김위드',
    tel: '01012345678',
    email: 'weeth@example.com',
    school: '가천대학교',
    department: '소프트웨어학과',
    studentId: '202312345',
    telPublic: true,
    emailPublic: true,
    studentInfoPublic: true,
    ...overrides,
  };
}

function createProfile(overrides: Partial<MyPageCurrentProfile> = {}): MyPageCurrentProfile {
  return {
    profileId: 7,
    name: '위드',
    profileImageUrl: null,
    headerImageUrl: null,
    bio: '',
    ...overrides,
  };
}

function setup({
  me = createMe(),
  profile = createProfile(),
  sharedClubNames = ['검도부'],
}: {
  me?: MyPageSummaryUser;
  profile?: MyPageCurrentProfile | null;
  sharedClubNames?: string[];
} = {}) {
  mockQueries.me = me;
  mockQueries.currentProfile = profile;
  mockQueries.profiles = profile
    ? [
        {
          ...profile,
          clubs: sharedClubNames.map((name, index) => ({
            clubId: index === 0 ? 'test-club-id' : `club-${index}`,
            name,
          })),
        },
      ]
    : [];

  const user = userEvent.setup();
  const view = render(<EditProfileContent schools={['가천대학교']} majors={['소프트웨어학과']} />);
  return { user, ...view };
}

function getSubmitButton() {
  return screen.getAllByRole('button', { name: '수정 완료' })[0];
}

function getTrackedEvent(name: string) {
  return mockTrackGA.mock.calls.find(([eventName]) => eventName === name)?.[1];
}

beforeAll(() => {
  // jsdom에 ResizeObserver가 없다. Radix Checkbox의 크기 측정용이라 동작 없는 대역으로 충분하다.
  global.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdateUser.mockResolvedValue(undefined);
  mockUpdateProfile.mockResolvedValue(undefined);
});

describe('EditProfileContent', () => {
  it('프로필과 개인정보를 한 화면에 적용 범위와 함께 보여 준다', () => {
    setup();

    expect(screen.getByRole('heading', { name: '내 정보 수정' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '검도부 프로필' })).toBeInTheDocument();
    expect(screen.getByText('검도부에만 적용')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '개인정보' })).toBeInTheDocument();
    expect(screen.getByText('모든 동아리에 적용')).toBeInTheDocument();
  });

  it('같은 프로필을 쓰는 동아리가 있으면 함께 바뀐다고 알린다', () => {
    setup({ sharedClubNames: ['검도부', '테니스부'] });

    expect(screen.getByText('검도부 · 테니스부에 적용')).toBeInTheDocument();
    expect(screen.getByText('여기서 고치면 테니스부 프로필도 함께 바뀌어요.')).toBeInTheDocument();
  });

  it('이름은 20자, 소개글은 30자까지 입력할 수 있다', () => {
    setup();

    expect(screen.getByRole('textbox', { name: '이름' })).toHaveAttribute('maxLength', '20');
    expect(screen.getByRole('textbox', { name: '소개글' })).toHaveAttribute('maxLength', '30');
  });

  it('아무것도 고치지 않으면 저장할 수 없다', () => {
    setup();

    expect(getSubmitButton()).toBeDisabled();
  });

  it('기존 이름이 20자를 넘으면 처음부터 오류를 보여 주고 저장할 수 없다', async () => {
    const { user } = setup({ profile: createProfile({ name: '가'.repeat(25) }) });

    expect(await screen.findByText('20자 이내로 입력해주세요')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕하세요');
    expect(getSubmitButton()).toBeDisabled();
  });

  it('이름이 공백뿐이면 저장할 수 없다', async () => {
    const { user } = setup();
    const nameInput = screen.getByRole('textbox', { name: '이름' });

    await user.clear(nameInput);
    await user.type(nameInput, '   ');

    expect(await screen.findByText('이름을 입력해주세요')).toBeInTheDocument();
    expect(getSubmitButton()).toBeDisabled();
  });

  it('개인정보 필수 항목이 비어 있으면 프로필만 고쳐도 저장할 수 없다', async () => {
    const { user } = setup({ me: createMe({ tel: null }) });

    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕하세요');

    expect(getSubmitButton()).toBeDisabled();
  });

  it('프로필만 고치면 프로필만 저장하고 마이페이지로 돌아간다', async () => {
    const { user } = setup();

    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕하세요');
    await user.click(getSubmitButton());

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('내 정보가 수정되었습니다.'));
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockUpdateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: 7, name: '위드', bio: '안녕하세요' }),
    );
    expect(useRouter().push).toHaveBeenCalledWith('/test-club-id/mypage');
    expect(getTrackedEvent('profile_edit_save')).toEqual({
      club_id: 'test-club-id',
      screen: 'my_info_edit',
      profile_changed: true,
      personal_info_changed: false,
      bio_added: true,
    });
  });

  it('한쪽만 저장에 실패하면 실패한 쪽을 알리고, 다시 누르면 실패한 쪽만 저장한다', async () => {
    mockUpdateProfile.mockRejectedValueOnce(new Error('network'));
    const { user } = setup();

    await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕하세요');
    await user.clear(screen.getByPlaceholderText('이메일을 입력하세요'));
    await user.type(screen.getByPlaceholderText('이메일을 입력하세요'), 'new@example.com');
    await user.click(getSubmitButton());

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        '개인정보는 저장했지만 프로필을 저장하지 못했어요. 다시 시도해 주세요.',
      ),
    );
    expect(useRouter().push).not.toHaveBeenCalled();

    await user.click(getSubmitButton());

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('내 정보가 수정되었습니다.'));
    expect(mockUpdateUser).toHaveBeenCalledTimes(1);
    expect(mockUpdateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({
          name: '김위드',
          email: 'new@example.com',
          tel: '01012345678',
        }),
      }),
    );
    expect(mockUpdateProfile).toHaveBeenCalledTimes(2);
    expect(getTrackedEvent('profile_edit_save')).toMatchObject({
      profile_changed: true,
      personal_info_changed: true,
    });
  });

  it('프로필이 없는 동아리에서는 개인정보만 고친다', async () => {
    const { user } = setup({ profile: null });

    expect(screen.queryByRole('textbox', { name: '이름' })).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('checkbox')[0]);
    await user.click(getSubmitButton());

    await waitFor(() => expect(mockUpdateUser).toHaveBeenCalledTimes(1));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  describe('이벤트', () => {
    it('열릴 때 들어온 경로와 비어 있는 필수 항목 수를 남긴다', async () => {
      jest
        .mocked(useSearchParams)
        .mockReturnValueOnce(new URLSearchParams('from=home_profile_incomplete') as never);
      setup({ me: createMe({ tel: null, studentId: null }) });

      await waitFor(() =>
        expect(getTrackedEvent('profile_edit_open')).toEqual({
          club_id: 'test-club-id',
          screen: 'my_info_edit',
          entry_point: 'home_profile_incomplete',
          personal_info_incomplete: true,
          empty_required_count: 2,
        }),
      );
    });

    it('고치다가 저장하지 않고 나가면 exit를 남긴다', async () => {
      const { user, unmount } = setup();

      await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
      unmount();

      expect(getTrackedEvent('profile_edit_exit')).toEqual({
        club_id: 'test-club-id',
        screen: 'my_info_edit',
        was_editing: true,
        empty_required_count: 0,
      });
    });

    it('저장한 뒤 화면을 벗어나면 exit를 남기지 않는다', async () => {
      const { user, unmount } = setup();

      await user.type(screen.getByRole('textbox', { name: '소개글' }), '안녕');
      await user.click(getSubmitButton());
      await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
      unmount();

      expect(getTrackedEvent('profile_edit_exit')).toBeUndefined();
    });
  });
});
