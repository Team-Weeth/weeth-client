import { render, screen } from '@testing-library/react';

import { LandingFooter } from '@/components/landing/LandingFooter';

describe('LandingFooter', () => {
  it('기본값에서는 업데이트 소식 링크를 숨긴다', () => {
    render(<LandingFooter />);

    expect(screen.queryByRole('link', { name: '업데이트 소식' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '서비스 소개' })).toBeInTheDocument();
  });

  it('showReleaseNotes 이면 업데이트 소식 링크를 보여준다', () => {
    render(<LandingFooter showReleaseNotes />);

    expect(screen.getByRole('link', { name: '업데이트 소식' })).toHaveAttribute(
      'href',
      '/release-notes',
    );
  });
});
