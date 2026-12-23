import { findFileByUrl, isSameFileUrl, urlMatchesStorageKey } from '@/lib/board/fileUrl';
import {
  isAttachmentNodeInContent,
  isFileReferencedInContent,
} from '@/lib/board/getUnreferencedFiles';
import { resolveContentFileUrls } from '@/lib/board/resolveContentFileUrls';
import { toDisplayImages } from '@/lib/board/toDisplayImages';
import { FILE_URL_ENVIRONMENTS, fileUrlsIn, toFileUrl } from '@/test-utils/fileUrlEnvironments';
import type { FileItem } from '@/types/file';

const STORAGE_KEYS = [
  'POST/2026-10/00000000-0000-4000-8000-000000000001_Sample(1)A_2주차.pdf',
  'POST/2026-10/00000000-0000-4000-8000-000000000003_회의록 [최종] #2 & Q&A.png',
];

function makeFileItem(overrides: Partial<FileItem>): FileItem {
  return {
    fileId: 1,
    fileName: 'a.png',
    fileUrl: '',
    storageKey: '',
    fileSize: 100,
    contentType: 'image/png',
    status: 'UPLOADED',
    ...overrides,
  };
}

const CASES = FILE_URL_ENVIRONMENTS.flatMap((env) =>
  STORAGE_KEYS.map((storageKey) => ({ env, storageKey, ...fileUrlsIn(env, storageKey) })),
);

describe.each(CASES)(
  '$env.name 환경 — $storageKey',
  ({ env, storageKey, responseUrl, contentUrl }) => {
    const file = makeFileItem({ fileUrl: responseUrl, storageKey });
    const attachmentHtml = `<div data-file-attachment="" data-src="${contentUrl}" data-file-name="x"></div>`;
    const imgHtml = `<img src="${contentUrl}" />`;

    it('본문 주소와 응답 주소를 같은 파일로 판정한다', () => {
      expect(urlMatchesStorageKey(contentUrl, storageKey)).toBe(true);
      expect(urlMatchesStorageKey(responseUrl, storageKey)).toBe(true);
      expect(isSameFileUrl(contentUrl, file)).toBe(true);
      expect(findFileByUrl(contentUrl, [file])).toBe(file);
    });

    it('presigned 쿼리가 붙은 본문 주소도 같은 파일로 판정한다', () => {
      expect(isSameFileUrl(`${contentUrl}?X-Amz-Signature=abc&X-Amz-Expires=60`, file)).toBe(true);
    });

    it('본문의 img·첨부 노드 참조를 인식한다', () => {
      expect(isFileReferencedInContent(file, imgHtml)).toBe(true);
      expect(isAttachmentNodeInContent(file, attachmentHtml)).toBe(true);
    });

    it(`본문 주소를 응답 fileUrl(${env.responseOrigin})로 치환한다`, () => {
      expect(resolveContentFileUrls(attachmentHtml, [file])).toContain(
        `data-src="${responseUrl.replace(/&/g, '&amp;')}"`,
      );
      expect(resolveContentFileUrls(imgHtml, [file])).toContain(
        `src="${responseUrl.replace(/&/g, '&amp;')}"`,
      );
    });

    it('목록 썸네일은 응답 fileUrl로 노출한다', () => {
      expect(toDisplayImages([file], imgHtml).map((f) => f.fileUrl)).toEqual([responseUrl]);
    });

    it('다른 파일과는 매칭하지 않는다', () => {
      const otherUrl = toFileUrl(env.contentOrigin, 'POST/2026-10/other.png');
      expect(isSameFileUrl(otherUrl, file)).toBe(false);
      expect(resolveContentFileUrls(`<img src="${otherUrl}" />`, [file])).toBe(
        `<img src="${otherUrl}" />`,
      );
    });
  },
);

describe('storageKey 원문 비교', () => {
  it.each(FILE_URL_ENVIRONMENTS)(
    '$name 환경: 파일명에 원래 든 %20과 공백을 서로 구분한다',
    (env) => {
      const literalKey = 'POST/2026-10/00000000-0000-4000-8000-000000000003_report%20final.png';
      const spaceKey = 'POST/2026-10/00000000-0000-4000-8000-000000000003_report final.png';
      const literal = fileUrlsIn(env, literalKey);

      expect(literal.contentUrl).toContain('report%2520final.png');
      expect(urlMatchesStorageKey(literal.contentUrl, literalKey)).toBe(true);
      expect(urlMatchesStorageKey(literal.responseUrl, literalKey)).toBe(true);
      expect(urlMatchesStorageKey(literal.contentUrl, spaceKey)).toBe(false);
      expect(urlMatchesStorageKey(fileUrlsIn(env, spaceKey).contentUrl, literalKey)).toBe(false);
    },
  );
});

describe('storageKey 경로 경계', () => {
  it('storageKey가 경로 중간 일부와만 겹치면 매칭하지 않는다', () => {
    expect(urlMatchesStorageKey('https://cdn.weeth.kr/POST/xa.png', 'a.png')).toBe(false);
  });

  it('외부 이미지는 응답 파일로 치환하지 않는다', () => {
    const file = makeFileItem({
      fileUrl: 'https://cdn.weeth.kr/POST/a.png',
      storageKey: 'POST/a.png',
    });
    expect(toDisplayImages([file], '<img src="https://example.com/b.png" />')[0].fileUrl).toBe(
      'https://example.com/b.png',
    );
  });
});
