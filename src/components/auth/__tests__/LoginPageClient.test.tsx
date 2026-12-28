import { render, screen } from '@testing-library/react';

import { LoginPageClient } from '@/components/auth/LoginPageClient';

jest.mock('@/lib/actions/auth', () => ({ agreeTermsAction: jest.fn() }));

describe('LoginPageClient', () => {
  it('로그인이 만료되어 넘어오면 안내를 표시한다', () => {
    render(<LoginPageClient isSessionExpired />);
    expect(screen.getByRole('status')).toHaveTextContent(
      '로그인이 만료되었어요. 다시 로그인해 주세요.',
    );
  });

  it('안내는 남기고 주소에서는 expired만 제거한다', () => {
    window.history.replaceState(null, '', '/login?expired=true&redirect=%2Fclub1%2Fboard');
    render(<LoginPageClient isSessionExpired redirectPath="/club1/board" />);

    expect(window.location.search).toBe('?redirect=%2Fclub1%2Fboard');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('일반 로그인에서는 만료 안내를 표시하지 않는다', () => {
    render(<LoginPageClient />);
    expect(screen.queryByText(/로그인이 만료되었어요/)).not.toBeInTheDocument();
  });
});
