import { common, createLowlight } from 'lowlight';

const lowlight = createLowlight(common);
const LANGUAGE_CLASS_PREFIX = 'language-';

// `hast` 타입 패키지를 직접 의존하지 않도록 lowlight 반환 타입에서 추출
type Root = ReturnType<typeof lowlight.highlight>;
type RootContent = Root['children'][number];
type HastElement = Extract<RootContent, { type: 'element' }>;
type ElementContent = HastElement['children'][number];

function languageOf(code: Element): string | undefined {
  const className = Array.from(code.classList).find((name) =>
    name.startsWith(LANGUAGE_CLASS_PREFIX),
  );
  return className?.slice(LANGUAGE_CLASS_PREFIX.length);
}

// lowlight 결과는 span과 텍스트로만 구성되므로 className만 옮겨 DOM 노드로 변환
function toDomNode(node: ElementContent): Node | null {
  if (node.type === 'text') return document.createTextNode(node.value);
  if (node.type !== 'element') return null;
  return toDomElement(node);
}

function toDomElement(node: HastElement): HTMLElement {
  const el = document.createElement(node.tagName);
  const { className } = node.properties;
  if (Array.isArray(className)) el.className = className.join(' ');
  node.children.forEach((child) => {
    const domChild = toDomNode(child);
    if (domChild) el.appendChild(domChild);
  });
  return el;
}

function toDomFragment(tree: Root): DocumentFragment {
  const fragment = document.createDocumentFragment();
  tree.children.forEach((child) => {
    const domChild = child.type === 'doctype' ? null : toDomNode(child);
    if (domChild) fragment.appendChild(domChild);
  });
  return fragment;
}

/**
 * 저장된 본문의 `pre > code`에 문법 강조 span(`hljs-*`) 적용
 *
 * 에디터는 lowlight 장식으로만 색을 입혀 저장 HTML에는 span이 없음.
 * 에디터(`CodeBlockLowlight`)와 같은 규칙으로 등록된 언어면 그 언어, 아니면 자동 감지
 */
function highlightCodeBlocks(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('pre > code').forEach((code) => {
    const text = code.textContent ?? '';
    const language = languageOf(code);
    const tree =
      language && lowlight.registered(language)
        ? lowlight.highlight(language, text)
        : lowlight.highlightAuto(text);
    // 자동 감지에 실패하면 빈 결과가 반환되므로 원문 유지
    if (tree.children.length === 0) return;
    // 텍스트 노드로만 넣어 코드 안 문자열이 태그로 해석되지 않음
    code.replaceChildren(toDomFragment(tree));
  });
}

export { highlightCodeBlocks };
