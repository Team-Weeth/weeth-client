import { render } from '@testing-library/react';

import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { isLeavingForSessionExpired } from '@/lib/auth/sessionExpired';
import { resetDrafts } from '@/test-utils/draft';

function Form() {
  useFormDraft({ form: 'sample', scope: 'club-1', value: '작성 중', onRestore: jest.fn() });
  return null;
}

describe('서버 액션의 만료 이동', () => {
  beforeEach(() => {
    resetDrafts();
    window.history.replaceState(null, '', '/club-1/home');
  });

  it.each([
    ['만료 로그인 화면으로 바뀌면 보존본을 유지한다', '/login?expired=true&redirect=%2F', 1],
    ['일반 로그인 화면으로 바뀌면 보존본을 삭제한다', '/login', 0],
    ['다른 화면으로 바뀌면 보존본을 삭제한다', '/club-1/board?expired=true', 0],
  ])('페이지를 새로 열지 않고 주소만 %s', (_, url, draftCount) => {
    const { unmount } = render(<Form />);
    expect(isLeavingForSessionExpired()).toBe(false);

    window.history.replaceState(null, '', url);
    unmount();

    expect(sessionStorage).toHaveLength(draftCount);
  });
});
