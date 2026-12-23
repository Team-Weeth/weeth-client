/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/download/route';
import { FILE_URL_ENVIRONMENTS, toFileUrl } from '@/test-utils/fileUrlEnvironments';

const STORAGE_KEY = 'POST/2026-10/00000000-0000-4000-8000-000000000001_Sample(1)A_2주차.pdf';

function requestDownload(url: string, fileName: string) {
  const params = new URLSearchParams({ url, fileName });
  return GET(new NextRequest(`http://localhost/api/download?${params.toString()}`));
}

beforeEach(() => {
  global.fetch = jest
    .fn()
    .mockResolvedValue(
      new Response('%PDF-1.4', { status: 200, headers: { 'content-type': 'application/pdf' } }),
    );
});

describe('GET /api/download', () => {
  it.each(FILE_URL_ENVIRONMENTS)(
    '$name 환경: PDF를 새 창으로 열지 않고 원본 파일명 첨부로 내려준다',
    async (env) => {
      const res = await requestDownload(
        toFileUrl(env.responseOrigin, STORAGE_KEY),
        'Sample(1)A_2주차.pdf',
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      const disposition = res.headers.get('content-disposition') ?? '';
      // inline이면 브라우저가 PDF 뷰어로 연다
      expect(disposition.startsWith('attachment;')).toBe(true);
      expect(decodeURIComponent(disposition.split("filename*=UTF-8''")[1])).toBe(
        'Sample(1)A_2주차.pdf',
      );
    },
  );

  it('허용되지 않은 호스트는 거부한다', async () => {
    const res = await requestDownload('https://example.com/a.pdf', 'a.pdf');
    expect(res.status).toBe(403);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('압축되지 않은 응답은 Content-Length를 전달한다', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response('%PDF-1.4', {
        status: 200,
        headers: { 'content-type': 'application/pdf', 'content-length': '8' },
      }),
    );
    const res = await requestDownload(
      toFileUrl(FILE_URL_ENVIRONMENTS[1].responseOrigin, STORAGE_KEY),
      'a.pdf',
    );
    expect(res.headers.get('content-length')).toBe('8');
  });
});
