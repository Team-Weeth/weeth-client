import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation';

import ReleaseNotesLayout from '@/app/(public)/release-notes/layout';
import { isReleaseNotesVisible } from '@/flags/release-notes/server';

jest.mock('@/flags/release-notes/server', () => ({ isReleaseNotesVisible: jest.fn() }));
jest.mock('@/components/release-note/ReleaseNoteHeader', () => ({
  ReleaseNoteHeader: () => <header>릴리즈 노트 헤더</header>,
}));
jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

const mockIsVisible = jest.mocked(isReleaseNotesVisible);

describe('ReleaseNotesLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('플래그가 켜져 있으면 헤더와 본문을 렌더링한다', async () => {
    mockIsVisible.mockResolvedValue(true);

    render(await ReleaseNotesLayout({ children: <p>본문</p> }));

    expect(screen.getByText('릴리즈 노트 헤더')).toBeInTheDocument();
    expect(screen.getByText('본문')).toBeInTheDocument();
  });

  it('플래그가 꺼져 있으면 404 처리한다', async () => {
    mockIsVisible.mockResolvedValue(false);

    await expect(ReleaseNotesLayout({ children: <p>본문</p> })).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });
});
