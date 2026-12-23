import { resolveContentFileUrls } from '@/lib/board/resolveContentFileUrls';

const STORAGE_KEY = 'POST/2026-10/00000000-0000-4000-8000-000000000001_Sample(1)A_2주차.pdf';
const S3_URL = `https://weeth-s3-prod.s3.ap-northeast-2.amazonaws.com/${encodeURI(STORAGE_KEY)}`;
const CDN_URL = `https://cdn.weeth.kr/${encodeURI(STORAGE_KEY)}`;

describe('resolveContentFileUrls', () => {
  it('파일 첨부 노드의 data-src를 CDN fileUrl로 바꾼다', () => {
    const html = `<div data-file-attachment="" data-src="${S3_URL}" data-file-name="a.pdf"></div>`;
    expect(resolveContentFileUrls(html, [{ fileUrl: CDN_URL, storageKey: STORAGE_KEY }])).toBe(
      `<div data-file-attachment="" data-src="${CDN_URL}" data-file-name="a.pdf"></div>`,
    );
  });

  it('img src도 storageKey 기준으로 바꾼다', () => {
    const key = 'POST/my file (1).png';
    const html =
      '<img src="https://weeth-s3-prod.s3.ap-northeast-2.amazonaws.com/POST/my%20file%20%281%29.png" />';
    expect(
      resolveContentFileUrls(html, [
        { fileUrl: 'https://cdn.weeth.kr/POST/a.png?x=1&y=2', storageKey: key },
      ]),
    ).toBe('<img src="https://cdn.weeth.kr/POST/a.png?x=1&amp;y=2" />');
  });

  it('storageKey가 일치하지 않는 외부 주소는 그대로 둔다', () => {
    const html = '<img src="https://example.com/other.png" />';
    expect(resolveContentFileUrls(html, [{ fileUrl: CDN_URL, storageKey: STORAGE_KEY }])).toBe(
      html,
    );
  });

  it('storageKey가 없으면 본문을 그대로 반환한다', () => {
    const html = `<img src="${S3_URL}" />`;
    expect(resolveContentFileUrls(html, [{ fileUrl: CDN_URL }])).toBe(html);
  });
});
