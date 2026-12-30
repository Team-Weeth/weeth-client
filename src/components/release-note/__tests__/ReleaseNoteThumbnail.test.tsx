import { render, screen } from '@testing-library/react';

import { ReleaseNoteThumbnail } from '@/components/release-note/ReleaseNoteThumbnail';

function renderThumbnail(props: Partial<React.ComponentProps<typeof ReleaseNoteThumbnail>> = {}) {
  return render(
    <ReleaseNoteThumbnail
      noteId={1}
      title="게시판 이미지 표시 개선"
      date="2026-12-31T00:00:00"
      thumbnailUrl={null}
      {...props}
    />,
  );
}

describe('ReleaseNoteThumbnail', () => {
  it('업로드한 썸네일이 없으면 기본 이미지 위에 날짜와 제목을 보여준다', () => {
    renderThumbnail();

    expect(screen.getByText('2026년 12월 31일 업데이트 소식')).toBeInTheDocument();
    expect(screen.getByText('게시판 이미지 표시 개선')).toBeInTheDocument();
  });

  it('업로드한 썸네일이 있으면 날짜와 제목을 얹지 않는다', () => {
    renderThumbnail({ thumbnailUrl: 'https://cdn.weeth.kr/thumbnail.png' });

    expect(screen.queryByText('2026년 12월 31일 업데이트 소식')).not.toBeInTheDocument();
    expect(screen.queryByText('게시판 이미지 표시 개선')).not.toBeInTheDocument();
  });

  it('compact 이면 기본 이미지에서 문구를 생략한다', () => {
    renderThumbnail({ compact: true });

    expect(screen.queryByText('게시판 이미지 표시 개선')).not.toBeInTheDocument();
  });
});
