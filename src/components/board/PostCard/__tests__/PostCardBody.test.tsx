import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

import { PostCardBody } from '@/components/board/PostCard/PostCardBody';
import { useLineClamp } from '@/hooks/useLineClamp';
import { resolveContentFileUrls } from '@/lib/board/resolveContentFileUrls';
import { FILE_URL_ENVIRONMENTS, fileUrlsIn } from '@/test-utils/fileUrlEnvironments';

jest.mock('isomorphic-dompurify', () => ({
  __esModule: true,
  default: { sanitize: (html: string) => html },
}));

jest.mock('@/hooks/useLineClamp', () => ({
  useLineClamp: jest.fn(),
}));

jest.mock('@/components/ui/FullscreenImageViewer', () => ({
  FullscreenImageViewer: ({ open, initialIndex }: { open: boolean; initialIndex: number }) =>
    open ? <div data-testid="image-viewer" data-initial-index={initialIndex} /> : null,
}));

const mockSetIsExpanded = jest.fn();

function setupLineClamp({ isClamped = false, isExpanded = false } = {}) {
  const ref = React.createRef<HTMLDivElement>();
  (useLineClamp as jest.Mock).mockReturnValue({
    ref,
    isClamped,
    isExpanded,
    setIsExpanded: mockSetIsExpanded,
  });
  return ref;
}

beforeEach(() => {
  setupLineClamp();
  mockSetIsExpanded.mockClear();
});

describe('PostCardBody', () => {
  it('크래시 없이 렌더링된다', () => {
    render(<PostCardBody content="<p>안녕하세요</p>" />);
    expect(screen.getByText('안녕하세요')).toBeInTheDocument();
  });

  describe('이미지 클릭 → 풀스크린 뷰어', () => {
    it('이미지를 클릭하면 뷰어가 열린다', async () => {
      const user = userEvent.setup();
      render(<PostCardBody content='<img src="/photo.png" alt="사진" />' />);

      await user.click(screen.getByRole('button', { name: '사진' }));

      expect(screen.getByTestId('image-viewer')).toBeInTheDocument();
    });

    it('이미지가 아닌 요소 클릭 시 뷰어가 열리지 않는다', async () => {
      const user = userEvent.setup();
      render(<PostCardBody content='<p>텍스트</p><img src="/photo.png" alt="사진" />' />);

      await user.click(screen.getByText('텍스트'));

      expect(screen.queryByTestId('image-viewer')).not.toBeInTheDocument();
    });

    it('여러 이미지 중 두 번째를 클릭하면 initialIndex가 1로 설정된다', async () => {
      const user = userEvent.setup();
      render(
        <PostCardBody content='<img src="/a.png" alt="첫 번째" /><img src="/b.png" alt="두 번째" />' />,
      );
      const imgs = screen.getAllByRole('button');

      await user.click(imgs[1]);

      expect(screen.getByTestId('image-viewer')).toHaveAttribute('data-initial-index', '1');
    });
  });

  describe('alt 속성 자동 보정', () => {
    it('alt가 없는 img에 빈 alt 속성이 추가된다', async () => {
      const { container } = render(<PostCardBody content='<img src="/photo.png" />' />);
      const img = container.querySelector('img')!;

      await waitFor(() => {
        expect(img).toHaveAttribute('alt', '');
      });
    });

    it('이미 alt가 있는 img는 그대로 유지된다', () => {
      render(<PostCardBody content='<img src="/photo.png" alt="사진 설명" />' />);
      expect(screen.getByRole('button', { name: '사진 설명' })).toHaveAttribute('alt', '사진 설명');
    });
  });

  it('이미지 묶음은 로드된 이미지 비율대로 너비를 나눈다', () => {
    const { container } = render(
      <PostCardBody content='<div data-image-group=""><figure><img src="a.png"></figure><figure><img src="b.png"></figure></div>' />,
    );
    const [wide, square] = Array.from(container.querySelectorAll('img'));
    const load = (img: HTMLImageElement, width: number, height: number) => {
      Object.defineProperty(img, 'naturalWidth', { value: width });
      Object.defineProperty(img, 'naturalHeight', { value: height });
      img.dispatchEvent(new Event('load'));
    };

    load(wide, 200, 100);
    load(square, 100, 100);

    const growOf = (img: HTMLImageElement) => Number(img.closest('figure')?.style.flexGrow);
    expect(growOf(square)).toBeGreaterThan(0);
    expect(growOf(wide)).toBe(growOf(square) * 2);
  });

  describe('expandable 접기/펼치기', () => {
    it('expandable 미지정이면 이어서 보기 버튼이 없다', () => {
      render(<PostCardBody content="<p>내용</p>" />);
      expect(screen.queryByRole('button', { name: '이어서 보기' })).not.toBeInTheDocument();
    });

    it('expandable=true이고 isClamped이면 이어서 보기 버튼이 표시된다', () => {
      setupLineClamp({ isClamped: true });
      render(<PostCardBody content="<p>내용</p>" expandable />);
      expect(screen.getByRole('button', { name: '이어서 보기' })).toBeInTheDocument();
    });

    it('expandable=true이어도 isClamped=false이면 이어서 보기 버튼이 없다', () => {
      render(<PostCardBody content="<p>내용</p>" expandable />);
      expect(screen.queryByRole('button', { name: '이어서 보기' })).not.toBeInTheDocument();
    });

    it('이어서 보기 버튼 클릭 시 setIsExpanded(true)가 호출된다', async () => {
      const user = userEvent.setup();
      setupLineClamp({ isClamped: true });
      render(<PostCardBody content="<p>내용</p>" expandable />);

      await user.click(screen.getByRole('button', { name: '이어서 보기' }));

      expect(mockSetIsExpanded).toHaveBeenCalledWith(true);
    });

    it('isExpanded=true이면 이어서 보기 버튼이 사라진다', () => {
      setupLineClamp({ isClamped: true, isExpanded: true });
      render(<PostCardBody content="<p>내용</p>" expandable />);
      expect(screen.queryByRole('button', { name: '이어서 보기' })).not.toBeInTheDocument();
    });
  });

  describe('파일 첨부 카드 (HTML 렌더링 경로)', () => {
    const STORAGE_KEY =
      'POST/2026-10/00000000-0000-4000-8000-000000000001_Sample(1)A_2주차 [최종].pdf';
    const ORIGINAL_NAME = 'Sample(1)A_2주차 [최종].pdf';

    function attachmentHtml(src: string, fileName?: string) {
      const nameAttr = fileName === undefined ? '' : ` data-file-name="${fileName}"`;
      return `<div data-file-attachment="" data-src="${src}"${nameAttr}></div>`;
    }

    function getDownloadParams() {
      const link = screen.getByRole('link');
      const href = new URL(link.getAttribute('href')!, 'http://localhost');
      return { link, href };
    }

    it.each(FILE_URL_ENVIRONMENTS)(
      '$name 환경: 응답 fileUrl로 원본 파일명 다운로드 링크를 만든다',
      (env) => {
        const { responseUrl, contentUrl } = fileUrlsIn(env, STORAGE_KEY);
        // PostDetailContent와 같이 본문 주소를 응답 fileUrl로 치환한 뒤 렌더링한다
        const content = resolveContentFileUrls(attachmentHtml(contentUrl, ORIGINAL_NAME), [
          { fileUrl: responseUrl, storageKey: STORAGE_KEY },
        ]);

        render(<PostCardBody content={content} />);

        const { link, href } = getDownloadParams();
        expect(href.pathname).toBe('/api/download');
        expect(href.searchParams.get('url')).toBe(responseUrl);
        expect(href.searchParams.get('fileName')).toBe(ORIGINAL_NAME);
        expect(link).toHaveAttribute('download', ORIGINAL_NAME);
        expect(link).not.toHaveAttribute('target');
        expect(link).toHaveTextContent(ORIGINAL_NAME);
      },
    );

    it('data-file-name이 없으면 저장 키에서 UUID를 뗀 이름을 쓴다', () => {
      const { contentUrl } = fileUrlsIn(FILE_URL_ENVIRONMENTS[0], STORAGE_KEY);

      render(<PostCardBody content={attachmentHtml(contentUrl)} />);

      expect(getDownloadParams().href.searchParams.get('fileName')).toBe(ORIGINAL_NAME);
    });

    it('data-file-name은 UUID처럼 보여도 원본 파일명으로 그대로 쓴다', () => {
      const { contentUrl } = fileUrlsIn(FILE_URL_ENVIRONMENTS[0], STORAGE_KEY);
      const explicitName = '00000000-0000-4000-8000-000000000001_report.pdf';

      render(<PostCardBody content={attachmentHtml(contentUrl, explicitName)} />);

      expect(getDownloadParams().href.searchParams.get('fileName')).toBe(explicitName);
    });

    it('이미지를 눌러 다시 렌더링돼도 첨부 카드와 이미지 접근성 속성이 유지된다', async () => {
      const user = userEvent.setup();
      const { contentUrl } = fileUrlsIn(FILE_URL_ENVIRONMENTS[0], STORAGE_KEY);

      render(
        <PostCardBody
          content={`<img src="/photo.png" alt="사진" />${attachmentHtml(contentUrl, ORIGINAL_NAME)}`}
        />,
      );
      await user.click(screen.getByRole('button', { name: '사진' }));

      expect(screen.getByTestId('image-viewer')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '사진' })).toBeInTheDocument();
      expect(screen.getByRole('link')).toHaveTextContent(ORIGINAL_NAME);
    });
  });
});
