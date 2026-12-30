import { generateJSON } from '@tiptap/core';
import type { JSONContent } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';

import { FileAttachment } from '@/components/board/Editor/extensions/FileAttachment';
import { InlineImage } from '@/components/board/Editor/extensions/InlineImage/InlineImage';
import { buildEditInitialContent } from '@/lib/board/editInitialContent';
import { FILE_URL_ENVIRONMENTS, fileUrlsIn } from '@/test-utils/fileUrlEnvironments';
import type { FileItem } from '@/types/file';

const IMAGE_KEY = 'POST/2026-04/dd07883a-c45e-4874-b6d4-5a4595a3d010_20260407_205736.jpg';
const PDF_KEY = 'POST/2026-04/f474b69c-a73c-4ae9-83be-8053f681419c_회의록 [최종].pdf';

function makeFile(overrides: Partial<FileItem>): FileItem {
  return {
    fileId: 1,
    fileName: 'a.png',
    fileUrl: '',
    storageKey: '',
    fileSize: 2048,
    contentType: 'image/jpeg',
    status: 'UPLOADED',
    ...overrides,
  };
}

// 전체 editorExtensions는 ESM 전용 lowlight를 불러와 Jest에서 파싱되지 않으므로 필요한 노드만 쓴다
const EXTENSIONS = [Document, Paragraph, Text, InlineImage, FileAttachment];

function nodeTypes(html: string): JSONContent[] {
  return generateJSON(html, EXTENSIONS).content ?? [];
}

describe.each(FILE_URL_ENVIRONMENTS)('$name 환경', (env) => {
  const image = fileUrlsIn(env, IMAGE_KEY);
  const pdf = fileUrlsIn(env, PDF_KEY);
  const imageFile = makeFile({
    fileId: 1,
    fileName: '20260407_205736.jpg',
    fileUrl: image.responseUrl,
    storageKey: IMAGE_KEY,
  });
  const pdfFile = makeFile({
    fileId: 2,
    fileName: '회의록 [최종].pdf',
    fileUrl: pdf.responseUrl,
    storageKey: PDF_KEY,
    contentType: 'application/pdf',
  });

  it('본문에 없는 구버전 첨부를 에디터 노드로 붙인다', () => {
    const html = buildEditInitialContent('<p>본문</p>', [imageFile, pdfFile]);
    const nodes = nodeTypes(html);

    expect(nodes.map((n) => n.type)).toEqual(['paragraph', 'inlineImage', 'fileAttachment']);
    expect(nodes[1].attrs).toMatchObject({ src: image.responseUrl });
    expect(nodes[2].attrs).toMatchObject({
      src: pdf.responseUrl,
      fileName: '회의록 [최종].pdf',
      fileSize: 2048,
      contentType: 'application/pdf',
    });
  });

  it('이미 본문에 있는 첨부는 중복으로 붙이지 않고 주소만 응답 fileUrl로 맞춘다', () => {
    const content =
      `<figure><img src="${image.contentUrl}" /></figure>` +
      `<div data-file-attachment="" data-src="${pdf.contentUrl}" data-file-name="회의록 [최종].pdf"></div>`;

    const nodes = nodeTypes(buildEditInitialContent(content, [imageFile, pdfFile]));

    expect(nodes.map((n) => n.type)).toEqual(['inlineImage', 'fileAttachment']);
    expect(nodes[0].attrs?.src).toBe(image.responseUrl);
    expect(nodes[1].attrs?.src).toBe(pdf.responseUrl);
  });
});

it('첨부가 없으면 본문을 그대로 반환한다', () => {
  expect(buildEditInitialContent('<p>본문</p>', [])).toBe('<p>본문</p>');
});

it('파일명의 특수문자를 속성 안에서 이스케이프한다', () => {
  const file = makeFile({
    fileName: 'a"b<c>.pdf',
    fileUrl: 'https://cdn.weeth.kr/POST/x.pdf',
    storageKey: 'POST/x.pdf',
    contentType: 'application/pdf',
  });
  const [node] = nodeTypes(buildEditInitialContent('', [file]));
  expect(node.attrs?.fileName).toBe('a"b<c>.pdf');
});
