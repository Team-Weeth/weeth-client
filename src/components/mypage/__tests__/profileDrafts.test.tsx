import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'next/navigation';

import { HomeProfileSetupModal } from '@/components/home/HomeProfileSetupModal';
import { AddProfilePageContent } from '@/components/mypage/AddProfilePageContent';
import { EditProfileContent } from '@/components/mypage/edit/EditProfileContent';
import { EditProfilePageContent } from '@/components/mypage/EditProfilePageContent';
import { ProfileManagementContent } from '@/components/mypage/ProfileManagementContent';
import { HOME_PROFILE_ADD_DRAFT_OWNER } from '@/constants/home/tutorial';
import {
  ADD_PROFILE_DRAFT_FORM,
  TUTORIAL_PROFILE_DRAFT_FORM,
} from '@/hooks/mypage/useAddProfileFlow';
import { getDraftKey, readDraft, saveDraft } from '@/lib/draft/sessionDraft';
import { server } from '@/mocks/server';
import { mockMatchMedia, stubLayoutObservers } from '@/test-utils/browser';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/auth/sessionExpired', () => ({
  isLeavingForSessionExpired: jest.fn(),
  redirectToSessionExpiredLogin: jest.fn(),
}));

const ok = (data: unknown) => HttpResponse.json({ code: 200, message: '성공', data });
const profile = (profileId: number, name: string) => ({
  profileId,
  name,
  bio: '소개',
  profileImageUrl: null,
  headerImageUrl: null,
  usingClubs: [],
});
const user1 = {
  name: '김위드',
  tel: '01012345678',
  email: 'a@b.com',
  school: '대학',
  department: '학과',
  studentId: '20260001',
  telPublic: true,
  emailPublic: true,
  studentInfoPublic: true,
};

const renderPage = (ui: React.ReactElement) =>
  render(ui, { wrapper: createWrapper(createQueryClient()) });

describe('프로필 입력값 보존', () => {
  beforeEach(() => {
    resetDrafts();
    mockMatchMedia(false);
    stubLayoutObservers();
    jest.mocked(useParams).mockReturnValue({ clubId: 'club-1', profileId: '1' });
    server.use(
      http.get('*/profiles', () =>
        ok({ profiles: [profile(1, '프로필1'), profile(2, '프로필2')] }),
      ),
      http.get('*/profiles/1', () => ok(profile(1, '프로필1'))),
      http.get('*', ({ request }) => {
        if (/assignable/.test(request.url)) return ok({ clubs: [] });
        if (/profiles\/\d+/.test(request.url)) return ok(profile(1, '프로필1'));
        if (/profiles/.test(request.url)) {
          return ok({ profiles: [profile(1, '프로필1'), profile(2, '프로필2')] });
        }
        if (/clubs$/.test(request.url)) return ok([]);
        return ok({ user: user1, currentProfile: { bio: '소개' }, usingProfiles: [], stats: {} });
      }),
    );
  });

  it('개인정보 수정은 서버 값이 늦게 도착해도 수정하던 값으로 복원한다', async () => {
    const user = userEvent.setup();
    const page = <EditProfileContent schools={['대학']} majors={['학과']} />;
    const { unmount } = renderPage(page);
    const email = await screen.findByDisplayValue('a@b.com');
    await user.clear(email);
    await user.type(email, 'new@b.com');
    leaveForSessionExpired(unmount);

    renderPage(page);

    expect(await screen.findByDisplayValue('new@b.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('20260001')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: '수정 완료' })[0]).toBeEnabled(),
    );
  });

  it('프로필 추가 모달을 다시 열고, 취소하면 삭제한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<ProfileManagementContent />);
    await user.click(await screen.findByRole('button', { name: '프로필 추가하기' }));
    await user.type(within(screen.getByRole('dialog')).getAllByRole('textbox')[0], '새 프로필');
    leaveForSessionExpired(unmount);

    renderPage(<ProfileManagementContent />);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByDisplayValue('새 프로필')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    expect(sessionStorage).toHaveLength(0);
  });

  it('복원된 프로필 추가 모달을 ESC로 닫으면 다시 열어도 비어 있다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<ProfileManagementContent />);
    await user.click(await screen.findByRole('button', { name: '프로필 추가하기' }));
    await user.type(within(screen.getByRole('dialog')).getAllByRole('textbox')[0], '새 프로필');
    leaveForSessionExpired(unmount);
    renderPage(<ProfileManagementContent />);
    await screen.findByDisplayValue('새 프로필');

    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: '프로필 추가하기' }));

    expect(within(screen.getByRole('dialog')).getAllByRole('textbox')[0]).toHaveValue('');
    expect(screen.queryByDisplayValue('새 프로필')).not.toBeInTheDocument();
  });

  it('홈 튜토리얼에서 연 프로필 추가 모달을 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<HomeProfileSetupModal open onOpenChange={jest.fn()} />);
    const createButton = await screen.findByRole('button', { name: '새 프로필 만들기' });
    await waitFor(() => expect(createButton).toBeEnabled());
    await user.click(createButton);
    await user.type((await screen.findAllByRole('textbox'))[0], '홈 프로필');
    leaveForSessionExpired(unmount);

    renderPage(<HomeProfileSetupModal open={false} onOpenChange={jest.fn()} />);

    expect(await screen.findByDisplayValue('홈 프로필')).toBeInTheDocument();
  });

  it('튜토리얼 모달은 수정할 프로필 조회가 끝난 뒤에 열어 새 프로필이 생기지 않게 한다', async () => {
    saveDraft(getDraftKey(`target:${HOME_PROFILE_ADD_DRAFT_OWNER}`), true);
    saveDraft(getDraftKey(`form:${TUTORIAL_PROFILE_DRAFT_FORM}`), {
      name: '홈 프로필',
      bio: '',
      step: 1,
      selectedClubIds: ['club-1'],
    });
    let respond: () => void = () => {};
    const responded = new Promise<void>((resolve) => (respond = resolve));
    server.use(
      http.get('*', async ({ request }) => {
        if (/assignable|profiles|clubs$/.test(request.url)) return undefined;
        await responded;
        return undefined;
      }),
    );

    renderPage(<HomeProfileSetupModal open={false} onOpenChange={jest.fn()} />);
    await act(async () => {});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    respond();
    expect(await screen.findByDisplayValue('홈 프로필')).toBeInTheDocument();
  });

  it('일반 추가 폼의 입력값을 튜토리얼 폼에 복원하지 않는다', async () => {
    const user = userEvent.setup();
    renderPage(<AddProfilePageContent />);
    await user.type((await screen.findAllByRole('textbox'))[0], '일반 프로필');

    expect(readDraft(getDraftKey(`form:${ADD_PROFILE_DRAFT_FORM}`))).toMatchObject({
      name: '일반 프로필',
    });
    expect(readDraft(getDraftKey(`form:${TUTORIAL_PROFILE_DRAFT_FORM}`))).toBeNull();
  });

  it('프로필 수정 모달은 수정하던 프로필로만 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<ProfileManagementContent />);
    await user.click((await screen.findAllByRole('button', { name: '프로필 수정' }))[1]);
    await user.type(screen.getByRole('textbox', { name: '이름' }), ' 변경');
    leaveForSessionExpired(unmount);

    renderPage(<ProfileManagementContent />);

    expect(await screen.findByRole('textbox', { name: '이름' })).toHaveValue('프로필2 변경');
  });

  it('모바일 추가 페이지는 진행하던 단계까지 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<AddProfilePageContent />);
    await user.type((await screen.findAllByRole('textbox'))[0], '새 프로필');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    leaveForSessionExpired(unmount);

    renderPage(<AddProfilePageContent />);

    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: '이전' }));
    expect(screen.getByDisplayValue('새 프로필')).toBeInTheDocument();
  });

  it('모바일 수정 페이지를 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<EditProfilePageContent />);
    await user.type(await screen.findByRole('textbox', { name: '소개글' }), ' 추가');
    leaveForSessionExpired(unmount);

    renderPage(<EditProfilePageContent />);

    expect(await screen.findByRole('textbox', { name: '소개글' })).toHaveValue('소개 추가');
  });
});
