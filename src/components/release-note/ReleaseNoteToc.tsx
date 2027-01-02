'use client';

import { useEffect, useState } from 'react';

import { cn } from '@/lib/cn';
import type { ReleaseNoteHeading } from '@/types/releaseNote';

interface ReleaseNoteTocProps {
  className?: string;
  headings: ReleaseNoteHeading[];
  /** 본문을 감싼 요소의 id. 이 안의 h1~h3 순서가 heading.index 와 같다 */
  bodyId: string;
}

/** 제목이 이 높이(헤더 아래) 위로 올라오면 해당 목차를 현재 위치로 본다 */
const ACTIVE_OFFSET = 120;

/**
 * tiptap 읽기 전용 렌더러는 heading id 를 보존하지 않아 앵커 링크 대신
 * 본문 안의 n번째 제목(h1~h3)으로 스크롤한다.
 */
function ReleaseNoteToc({ className, headings, bodyId }: ReleaseNoteTocProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const targets = document.getElementById(bodyId)?.querySelectorAll('h1, h2, h3');
    if (!targets || targets.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom) {
        setActiveIndex(targets.length - 1);
        return;
      }
      let current = 0;
      targets.forEach((target, index) => {
        if (target.getBoundingClientRect().top <= ACTIVE_OFFSET) current = index;
      });
      setActiveIndex(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [bodyId]);

  if (headings.length === 0) return null;

  const scrollTo = (index: number) => {
    const targets = document.getElementById(bodyId)?.querySelectorAll('h1, h2, h3');
    targets?.[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav aria-label="목차" className={cn('flex flex-col gap-200', className)}>
      <p className="typo-caption1 text-text-alternative">목차</p>
      <ul className="border-line flex flex-col gap-100 border-l">
        {headings.map((heading) => (
          <li key={heading.index}>
            <button
              type="button"
              onClick={() => scrollTo(heading.index)}
              aria-current={heading.index === activeIndex ? 'location' : undefined}
              className={cn(
                'typo-body2 -ml-px cursor-pointer border-l py-100 text-left transition-colors hover:border-current',
                heading.index === activeIndex
                  ? 'text-text-strong border-current font-semibold'
                  : 'text-text-alternative hover:text-text-strong border-transparent',
                // 단계별 들여쓰기
                heading.level === 1 && 'pl-300',
                heading.level === 2 && 'pl-500',
                heading.level === 3 && 'pl-700',
              )}
            >
              {heading.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { ReleaseNoteToc, type ReleaseNoteTocProps };
