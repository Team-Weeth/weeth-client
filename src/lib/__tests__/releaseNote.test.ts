import {
  extractReleaseNoteAttachments,
  extractReleaseNoteHeadings,
  formatReleaseNoteHeading,
  formatReleaseNoteThumbnailDate,
  toExistingThumbnailBody,
} from '@/lib/releaseNote';

describe('toExistingThumbnailBody', () => {
  it.each(['https://weeth-s3-dev.s3.ap-northeast-2.amazonaws.com', 'https://cdn.weeth.kr'])(
    '%s 주소의 경로를 storageKey 로 복원한다',
    (host) => {
      expect(
        toExistingThumbnailBody(
          `${host}/RELEASE_NOTE/2026-11/abc_%EC%8D%B8%EB%84%A4%EC%9D%BC.webp`,
        ),
      ).toEqual({
        fileName: 'abc_썸네일.webp',
        storageKey: 'RELEASE_NOTE/2026-11/abc_썸네일.webp',
        fileSize: 1,
        contentType: 'image/webp',
      });
    },
  );

  it('URL 이 아니면 undefined 를 반환한다', () => {
    expect(toExistingThumbnailBody('not-a-url')).toBeUndefined();
  });
});

describe('extractReleaseNoteHeadings', () => {
  it('h1~h3 를 단계와 함께 문서 순서대로 추출한다', () => {
    const html =
      '<h1>개요</h1><h2>첫 기능</h2><p>본문</p><h3>소제목</h3><h4>제외</h4><h2>두 번째 <strong>기능</strong></h2>';

    expect(extractReleaseNoteHeadings(html)).toEqual([
      { text: '개요', level: 1, index: 0 },
      { text: '첫 기능', level: 2, index: 1 },
      { text: '소제목', level: 3, index: 2 },
      { text: '두 번째 기능', level: 2, index: 3 },
    ]);
  });

  it('빈 제목은 제외하되 본문 속 순서(index)는 유지한다', () => {
    expect(extractReleaseNoteHeadings('<h2></h2><h3>기능</h3>')).toEqual([
      { text: '기능', level: 3, index: 1 },
    ]);
  });
});

describe('extractReleaseNoteAttachments', () => {
  const attachment = (src: string, name: string) =>
    `<div data-file-attachment="" data-src="${src}" data-file-name="${name}" data-file-size="1024" data-content-type="application/pdf"></div>`;

  it('첨부 노드를 문서 순서대로 뽑고 같은 파일은 한 번만 넣는다', () => {
    const html = `<p>본문</p>${attachment('https://cdn.weeth.kr/a.pdf', 'A &amp; B.pdf')}<img src="https://cdn.weeth.kr/x.png">${attachment('https://cdn.weeth.kr/b.pdf', 'b.pdf')}${attachment('https://cdn.weeth.kr/a.pdf', 'A &amp; B.pdf')}`;

    expect(extractReleaseNoteAttachments(html)).toEqual([
      {
        id: 'https://cdn.weeth.kr/a.pdf',
        fileUrl: 'https://cdn.weeth.kr/a.pdf',
        fileName: 'A & B.pdf',
        fileSize: 1024,
        contentType: 'application/pdf',
      },
      expect.objectContaining({ fileUrl: 'https://cdn.weeth.kr/b.pdf', fileName: 'b.pdf' }),
    ]);
  });

  it('data-file-name이 없으면 주소에서 디코딩하고 UUID 접두사를 뗀 파일명을 쓴다', () => {
    const html =
      '<div data-file-attachment="" data-src="https://cdn.weeth.kr/POST/00000000-0000-4000-8000-000000000001_%ED%9A%8C%EC%9D%98%EB%A1%9D%201.pdf"></div>';

    expect(extractReleaseNoteAttachments(html)[0].fileName).toBe('회의록 1.pdf');
  });

  it('첨부가 없으면 빈 배열을 반환한다', () => {
    expect(
      extractReleaseNoteAttachments('<p>본문</p><img src="https://cdn.weeth.kr/x.png">'),
    ).toEqual([]);
  });
});

describe('formatReleaseNoteHeading', () => {
  it('날짜를 "YYYY.MM.DD 업데이트" 형식으로 만든다', () => {
    expect(formatReleaseNoteHeading('2026-08-01T00:00:00')).toBe('2026.08.01 업데이트');
  });

  it('날짜가 없으면 "업데이트"만 반환한다', () => {
    expect(formatReleaseNoteHeading(null)).toBe('업데이트');
  });
});

describe('formatReleaseNoteThumbnailDate', () => {
  it('날짜를 "YYYY년 M월 D일 업데이트 소식" 형식으로 만든다', () => {
    expect(formatReleaseNoteThumbnailDate('2026-08-01T00:00:00')).toBe(
      '2026년 8월 1일 업데이트 소식',
    );
  });

  it('날짜가 없으면 "업데이트 소식"만 반환한다', () => {
    expect(formatReleaseNoteThumbnailDate(null)).toBe('업데이트 소식');
  });
});
