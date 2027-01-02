import { act, render, screen } from '@testing-library/react';

import { ReleaseNoteToc } from '@/components/release-note/ReleaseNoteToc';
import type { ReleaseNoteHeading } from '@/types/releaseNote';

const HEADINGS: ReleaseNoteHeading[] = [
  { text: '첫 번째', level: 1, index: 0 },
  { text: '두 번째', level: 1, index: 1 },
];

const tops: Record<string, number> = {};

function setTops(first: number, second: number) {
  tops['첫 번째'] = first;
  tops['두 번째'] = second;
}

function renderToc() {
  setTops(300, 800);
  render(
    <>
      <ReleaseNoteToc headings={HEADINGS} bodyId="body" />
      <div id="body">
        <h1>첫 번째</h1>
        <h1>두 번째</h1>
      </div>
    </>,
  );
}

async function scrollTo() {
  await act(async () => {
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
}

describe('ReleaseNoteToc', () => {
  beforeEach(() => {
    // jsdom 의 scrollHeight 는 0 이라 항상 "맨 아래"로 판단되므로 긴 문서처럼 만든다
    jest.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return { top: tops[this.textContent ?? ''] ?? 0 } as DOMRect;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('처음에는 첫 번째 목차가 현재 위치로 표시된다', () => {
    renderToc();

    expect(screen.getByRole('button', { name: '첫 번째' })).toHaveAttribute(
      'aria-current',
      'location',
    );
  });

  it('스크롤해서 다음 제목에 도달하면 그 목차가 현재 위치로 바뀐다', async () => {
    renderToc();
    setTops(-300, 80);

    await scrollTo();

    expect(screen.getByRole('button', { name: '두 번째' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    expect(screen.getByRole('button', { name: '첫 번째' })).not.toHaveAttribute('aria-current');
  });
});
