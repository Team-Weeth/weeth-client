import { Editor, Node } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import {
  canShowBlockAddMenu,
  getBlockAddLine,
  insertHorizontalRule,
  shouldOpenUpward,
} from '@/lib/board/editor/blockAddMenu';

const ATOM_BLOCKS = ['inlineImage', 'imageGroup', 'fileAttachment'];

const atomExtensions = ATOM_BLOCKS.map((name) =>
  Node.create({
    name,
    group: 'block',
    atom: true,
    parseHTML: () => [{ tag: `div[data-type="${name}"]` }],
    renderHTML: () => ['div', { 'data-type': name }, ['div', { 'data-block-body': '' }]],
  }),
);

let editor: Editor;

function createEditor(blocks: string[], editable = true) {
  editor = new Editor({
    editable,
    extensions: [Document, Paragraph, Text, HorizontalRule, ...atomExtensions],
    content: { type: 'doc', content: blocks.map((type) => ({ type })) },
  });
  return editor;
}

function blockTypes() {
  return editor.getJSON().content?.map((node) => node.type);
}

afterEach(() => editor.destroy());

describe('canShowBlockAddMenu', () => {
  it.each([...ATOM_BLOCKS, 'horizontalRule'])('%s 블록을 선택하면 표시한다', (type) => {
    createEditor([type, 'paragraph']).commands.setNodeSelection(0);
    expect(canShowBlockAddMenu(editor)).toBe(true);
  });

  it('텍스트 블록에 커서가 있으면 표시한다', () => {
    createEditor(['paragraph']).commands.setTextSelection(1);
    expect(canShowBlockAddMenu(editor)).toBe(true);
  });

  it('텍스트를 드래그해 선택하면 숨긴다', () => {
    createEditor(['paragraph']).commands.setContent('<p>본문</p>');
    editor.commands.setTextSelection({ from: 1, to: 3 });
    expect(canShowBlockAddMenu(editor)).toBe(false);
  });

  it('읽기 전용이면 숨긴다', () => {
    createEditor(['inlineImage'], false).commands.setNodeSelection(0);
    expect(canShowBlockAddMenu(editor)).toBe(false);
  });
});

describe('getBlockAddLine', () => {
  it('이미지는 노드 뷰 여백을 제외한 본체 상단을 기준으로 한다', () => {
    createEditor(['inlineImage', 'paragraph']).commands.setNodeSelection(0);
    const body = editor.view.dom.querySelector('[data-block-body]')!;
    jest.spyOn(body, 'getBoundingClientRect').mockReturnValue({ top: 120, height: 500 } as DOMRect);

    expect(getBlockAddLine(editor)).toEqual({ top: 120, height: 40 });
  });
});

describe('shouldOpenUpward', () => {
  it.each([
    ['아래 공간이 충분하면 아래로', 100, 800, false],
    ['아래 공간이 부족하면 위로', 700, 800, true],
    ['위아래 모두 부족하면 더 넓은 아래로', 20, 150, false],
  ])('%s 연다', (_, top, viewportHeight, expected) => {
    expect(shouldOpenUpward({ top, bottom: top + 28 }, 120, viewportHeight)).toBe(expected);
  });
});

describe('insertHorizontalRule', () => {
  it.each(ATOM_BLOCKS)('선택된 %s 블록을 지우지 않고 바로 뒤에 추가한다', (type) => {
    createEditor([type, 'paragraph']).commands.setNodeSelection(0);
    insertHorizontalRule(editor);
    expect(blockTypes()).toEqual([type, 'horizontalRule', 'paragraph']);
    expect(editor.state.selection.$from.parent.type.name).toBe('paragraph');
  });

  it('마지막 블록이면 이어서 입력할 문단도 추가한다', () => {
    createEditor(['paragraph', 'inlineImage']).commands.setNodeSelection(2);
    insertHorizontalRule(editor);
    expect(blockTypes()).toEqual(['paragraph', 'inlineImage', 'horizontalRule', 'paragraph']);
    expect(editor.state.selection.$from.parent.type.name).toBe('paragraph');
  });
});
