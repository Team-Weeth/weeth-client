import { highlightCodeBlocks } from '@/lib/board/highlightCodeBlocks';

function render(html: string) {
  const root = document.createElement('div');
  root.innerHTML = html;
  highlightCodeBlocks(root);
  return root;
}

describe('highlightCodeBlocks', () => {
  it('지정된 언어로 문법 강조 span을 추가한다', () => {
    const root = render('<pre><code class="language-python">def f(x):\n    return x</code></pre>');

    expect(root.querySelector('.hljs-keyword')).toHaveTextContent('def');
  });

  it('언어가 없으면 자동 감지로 강조한다', () => {
    const root = render('<pre><code>function add(a, b) {\n  return a + b;\n}</code></pre>');

    expect(root.querySelectorAll('[class^="hljs-"]').length).toBeGreaterThan(0);
  });

  it('코드 텍스트는 바꾸지 않고, 태그처럼 보이는 문자열을 실행하지 않는다', () => {
    const text = 'const s = "<img src=x onerror=alert(1)>";';
    const root = render(
      `<pre><code class="language-javascript">${text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>`,
    );

    expect(root.querySelector('code')).toHaveTextContent(text);
    expect(root.querySelector('img')).toBeNull();
  });

  it.each([
    ['언어 미지정', '<pre><code>hello</code></pre>'],
    ['미등록 언어', '<pre><code class="language-unknown">hello</code></pre>'],
  ])('%s 코드의 자동 감지 결과가 비어도 원문을 유지한다', (_, html) => {
    expect(render(html).querySelector('code')).toHaveTextContent('hello');
  });

  it('인라인 코드는 건드리지 않는다', () => {
    const root = render('<p><code>const a = 1</code></p>');

    expect(root.querySelector('code')?.innerHTML).toBe('const a = 1');
  });
});
