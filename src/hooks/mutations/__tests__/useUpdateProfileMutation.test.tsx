import { act, renderHook } from '@testing-library/react';
import { useUpdateProfileMutation } from '@/hooks/mutations/useUpdateProfileMutation';
import { mypageApi } from '@/lib/apis/mypage';
import { useUserStore } from '@/stores/useUserStore';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/actions/home', () => ({ revalidateHomeDashboard: jest.fn() }));
jest.mock('@/lib/apis/mypage', () => ({
  mypageApi: { updateUser: jest.fn(), deleteProfileImage: jest.fn() },
}));

const USER = {
  name: '계정이름',
  email: 'weeth@example.com',
  studentId: '202312345',
  tel: '01012345678',
  school: '가천대학교',
  department: '소프트웨어학과',
  telPublic: true,
  emailPublic: true,
  studentInfoPublic: true,
};

beforeEach(() => {
  jest.mocked(mypageApi.updateUser).mockResolvedValue(undefined as never);
  jest.mocked(mypageApi.deleteProfileImage).mockResolvedValue(undefined as never);
  useUserStore.setState({ name: '프로필이름', profileImageUrl: 'https://example.com/me.png' });
});

it.each([
  [false, 'https://example.com/me.png'],
  [true, null],
])(
  '개인정보를 저장해도 스토어의 프로필 이름은 그대로다 (이미지 초기화: %p)',
  async (resetImage, profileImageUrl) => {
    const { result } = renderHook(() => useUpdateProfileMutation(), {
      wrapper: createWrapper(createQueryClient()),
    });

    await act(() => result.current.mutateAsync({ clubId: 'club-1', user: USER, resetImage }));

    expect(mypageApi.updateUser).toHaveBeenCalledWith(USER);
    expect(useUserStore.getState()).toMatchObject({ name: '프로필이름', profileImageUrl });
  },
);
