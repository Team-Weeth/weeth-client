import { hasPostChanges, removeLocalFileNodes, toPostDraft } from '@/lib/board/postDraft';
import { usePostStore, type UploadFileItem } from '@/stores/usePostStore';

function createFile(overrides: Partial<UploadFileItem>): UploadFileItem {
  return {
    id: '1',
    fileName: 'a.png',
    fileUrl: 'https://cdn/a.png',
    storageKey: 'a.png',
    fileSize: 1,
    contentType: 'image/png',
    uploaded: true,
    ...overrides,
  };
}

describe('removeLocalFileNodes', () => {
  it('업로드 전 이미지와 첨부만 제거하고 나머지는 유지한다', () => {
    const html =
      '<p>본문</p><figure><img src="blob:x"></figure><div data-file-attachment="" data-src="blob:y"></div><figure><img src="https://cdn/a.png"></figure>';

    expect(removeLocalFileNodes(html)).toBe(
      '<p>본문</p><figure><img src="https://cdn/a.png"></figure>',
    );
  });

  it('묶음 이미지가 1장만 남으면 단일 이미지로 바꾼다', () => {
    const html =
      '<div data-image-group=""><figure><img src="https://cdn/a.png"></figure><figure><img src="blob:x"></figure></div>';

    expect(removeLocalFileNodes(html)).toBe('<figure><img src="https://cdn/a.png"></figure>');
  });

  it('묶음 이미지가 모두 업로드 전이면 묶음도 제거한다', () => {
    const html =
      '<p>본문</p><div data-image-group=""><figure><img src="blob:x"></figure><figure><img src="blob:y"></figure></div>';

    expect(removeLocalFileNodes(html)).toBe('<p>본문</p>');
  });
});

describe('toPostDraft', () => {
  it('업로드가 끝난 파일만 담는다', () => {
    const uploaded = createFile({ id: '1' });
    const uploading = createFile({ id: '2', uploaded: false, file: new File([], 'b.png') });

    const draft = toPostDraft({ ...usePostStore.getState(), files: [uploaded, uploading] });

    expect(draft.files.map((f) => f.id)).toEqual(['1']);
  });
});

describe('hasPostChanges', () => {
  const EMPTY_POST = { board: 2, title: '', content: '', files: [], _snapshot: null };
  const snapshot = { board: 2, title: '제목', content: '<p>본문</p>', fileIds: ['1'] };

  it.each([
    [
      '빈 작성 화면',
      { board: 2, title: '', content: '<p></p>', files: [], _snapshot: null },
      false,
    ],
    ['제목만 입력', { board: 2, title: '제목', content: '', files: [], _snapshot: null }, true],
    ['수정 전 원본', { ...snapshot, files: [createFile({})], _snapshot: snapshot }, false],
    ['첨부를 지운 수정', { ...snapshot, files: [], _snapshot: snapshot }, true],
    [
      '게시판만 바꾼 수정',
      { ...snapshot, board: 3, files: [createFile({})], _snapshot: snapshot },
      true,
    ],
    ['구분선만 넣은 글', { ...EMPTY_POST, content: '<p></p><hr><p></p>' }, true],
    [
      '빈 표만 넣은 글',
      { ...EMPTY_POST, content: '<table><tbody><tr><td><p></p></td></tr></tbody></table>' },
      true,
    ],
  ])('%s', (_, state, expected) => {
    expect(hasPostChanges(state)).toBe(expected);
  });
});
