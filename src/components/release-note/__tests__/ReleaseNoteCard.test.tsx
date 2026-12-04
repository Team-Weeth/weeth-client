import { render, screen } from '@testing-library/react';

import { ReleaseNoteCard } from '@/components/release-note/ReleaseNoteCard';
import type { ReleaseNoteSummary } from '@/types/releaseNote';

function createNote(overrides: Partial<ReleaseNoteSummary> = {}): ReleaseNoteSummary {
  return {
    id: 7,
    title: '게시판 이미지 표시 개선',
    summary: '이미지가 중복으로 보이지 않아요.',
    thumbnailUrl: null,
    status: 'PUBLISHED',
    releasedAt: '2026-11-02T00:00:00',
    publishedAt: '2026-11-01T18:00:00',
    ...overrides,
  };
}

describe('ReleaseNoteCard', () => {
  it('업데이트 일자 제목, 노트 제목, 요약을 렌더링한다', () => {
    render(<ReleaseNoteCard note={createNote()} />);

    expect(screen.getByRole('heading', { name: '2026.11.02 업데이트' })).toBeInTheDocument();
    expect(screen.getByText('이미지가 중복으로 보이지 않아요.')).toBeInTheDocument();
  });

  it('상세 페이지로 연결되는 링크를 가진다', () => {
    render(<ReleaseNoteCard note={createNote()} />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/release-notes/7');
  });

  it('업데이트 일자가 없으면 발행일을 제목에 사용한다', () => {
    render(<ReleaseNoteCard note={createNote({ releasedAt: null })} />);

    expect(screen.getByRole('heading', { name: '2026.11.01 업데이트' })).toBeInTheDocument();
  });
});
