import type { Editor } from '@tiptap/core';
import { NodeSelection, Selection } from '@tiptap/pm/state';

const TEXT_BLOCK_TYPES = ['paragraph', 'heading'];

// 이미지처럼 큰 블록은 상단에, 구분선·파일처럼 낮은 블록은 세로 중앙에 버튼을 맞추기 위한 기준 높이
const MAX_LINE_HEIGHT = 40;

// 버튼과 메뉴 사이 간격(4px) + 화면 가장자리 여백(8px)
const MENU_VIEWPORT_MARGIN = 12;

/** 이미지·이미지 그룹·파일·구분선처럼 커서가 들어갈 수 없는 블록의 선택 여부 */
function isAtomBlockSelection(selection: Selection): selection is NodeSelection {
  return selection instanceof NodeSelection && selection.node.isBlock && selection.node.isAtom;
}

function canShowBlockAddMenu(editor: Editor): boolean {
  if (!editor.isEditable || editor.isActive('table') || editor.isActive('codeBlock')) return false;

  const { selection } = editor.state;
  if (isAtomBlockSelection(selection)) return true;
  return selection.empty && TEXT_BLOCK_TYPES.includes(selection.$from.parent.type.name);
}

/** 버튼을 세로 중앙 정렬할 줄의 화면 좌표 */
function getBlockAddLine(editor: Editor): { top: number; height: number } {
  const { view, state } = editor;
  const { selection } = state;

  if (isAtomBlockSelection(selection)) {
    const dom = view.nodeDOM(selection.from);
    if (dom instanceof HTMLElement) {
      // 노드 뷰 상단의 GapZone·여백을 제외한 실제 블록 기준
      const body = dom.querySelector('[data-block-body]') ?? dom;
      const { top, height } = body.getBoundingClientRect();
      return { top, height: Math.min(height, MAX_LINE_HEIGHT) };
    }
  }

  const { top, bottom } = view.coordsAtPos(selection.from);
  return { top, height: bottom - top };
}

/** 아래 공간이 부족하고 위쪽이 더 넓으면 메뉴를 버튼 위로 열지 여부 */
function shouldOpenUpward(
  button: { top: number; bottom: number },
  menuHeight: number,
  viewportHeight: number,
): boolean {
  const spaceBelow = viewportHeight - button.bottom;
  return spaceBelow < menuHeight + MENU_VIEWPORT_MARGIN && button.top > spaceBelow;
}

/** 구분선 삽입. 이미지 등이 선택된 상태면 덮어쓰지 않고 그 뒤에 추가 */
function insertHorizontalRule(editor: Editor): void {
  const { selection } = editor.state;

  if (!isAtomBlockSelection(selection)) {
    editor.chain().focus().setHorizontalRule().run();
    return;
  }

  // `setHorizontalRule`은 선택된 노드를 구분선으로 대체하므로 직접 삽입
  const insertAt = selection.to;
  editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      const { horizontalRule, paragraph } = state.schema.nodes;
      const isLastBlock = !tr.doc.resolve(insertAt).nodeAfter;
      const rule = horizontalRule.create();
      tr.insert(insertAt, isLastBlock ? [rule, paragraph.create()] : rule);
      tr.setSelection(Selection.near(tr.doc.resolve(insertAt + rule.nodeSize)));
      tr.scrollIntoView();
      return true;
    })
    .run();
}

export { canShowBlockAddMenu, getBlockAddLine, insertHorizontalRule, shouldOpenUpward };
