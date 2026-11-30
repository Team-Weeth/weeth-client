'use client';

import { cn } from '@/lib/cn';
import type { ReleaseNoteHeading } from '@/types/releaseNote';

interface ReleaseNoteTocProps {
  className?: string;
  headings: ReleaseNoteHeading[];
  /** 본문을 감싼 요소의 id. 이 안의 h1~h3 순서가 heading.index 와 같다 */
  bodyId: string;
}

/**
 * tiptap 읽기 전용 렌더러는 heading id 를 보존하지 않아 앵커 링크 대신
 * 본문 안의 n번째 제목(h1~h3)으로 스크롤한다.
 */
function ReleaseNoteToc({ className, headings, bodyId }: ReleaseNoteTocProps) {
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
              className={cn(
                'typo-body2 text-text-alternative hover:text-text-strong -ml-px cursor-pointer border-l border-transparent py-100 text-left transition-colors hover:border-current',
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
