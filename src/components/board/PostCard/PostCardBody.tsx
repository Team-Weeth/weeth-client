'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import DOMPurify from 'isomorphic-dompurify';
import { cn } from '@/lib/cn';
import { stripUuidPrefix } from '@/lib/board';
import { fileNameFromUrl } from '@/lib/board/fileUrl';
import { buildDownloadUrl, openOriginalInNativeApp } from '@/lib/download';
import { useLineClamp } from '@/hooks/useLineClamp';
import type { FullscreenImageViewerImage } from '@/components/ui/FullscreenImageViewer';

const FullscreenImageViewer = dynamic(
  () =>
    import('@/components/ui/FullscreenImageViewer').then((mod) => ({
      default: mod.FullscreenImageViewer,
    })),
  { ssr: false },
);

import { ExpandButton } from './ExpandButton';

interface PostCardBodyProps {
  className?: string;
  content: string;
  expandable?: boolean;
  /** Set true for the LCP image: injects fetchpriority="high" into the first <img> in content */
  priority?: boolean;
}

function PostCardBody({
  className,
  content,
  expandable = false,
  priority = false,
}: PostCardBodyProps) {
  const sanitized = DOMPurify.sanitize(content, {
    ADD_TAGS: ['figure'],
    ADD_ATTR: [
      'target',
      'rel',
      'colwidth',
      'data-file-attachment',
      'data-src',
      'data-file-name',
      'data-file-size',
      'data-content-type',
      'data-text-align',
      'data-image-group',
      'fetchpriority',
    ],
  });

  // Inject fetchpriority="high" into the first <img> for LCP optimization.
  // Applied after sanitization so DOMPurify does not strip the attribute.
  const html = priority ? sanitized.replace(/<img\b/, '<img fetchpriority="high"') : sanitized;

  const { ref, isClamped, isExpanded, setIsExpanded } = useLineClamp<HTMLDivElement>(
    expandable,
    sanitized,
  );

  // alt 속성이 없는 img 요소에 alt="" 를, 인라인 이미지에 키보드 접근성 속성을 추가한다.
  // DOM 직접 조작(외부 시스템 업데이트) — setState 를 호출하지 않아 cascade 렌더 없음.
  useEffect(() => {
    if (!ref.current) return;
    ref.current.querySelectorAll<HTMLImageElement>('img:not([alt])').forEach((img) => {
      img.setAttribute('alt', '');
    });
    ref.current.querySelectorAll<HTMLImageElement>('img[src]').forEach((img) => {
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
    });
  }, [sanitized, ref]);

  // Tiptap FileAttachment 노드는 빈 <div data-file-attachment>로 직렬화된다.
  // 에디터 밖(읽기 모드)에서는 NodeView가 동작하지 않으므로, DOM에서 직접 다운로드 링크로 채운다.
  useEffect(() => {
    if (!ref.current) return;
    ref.current.querySelectorAll<HTMLDivElement>('div[data-file-attachment]').forEach((el) => {
      if (el.children.length > 0) return;
      const src = el.getAttribute('data-src');
      if (!src) return;
      // data-file-name은 업로드한 원본 파일명이라 그대로 쓴다.
      // 없을 때만 주소(저장 키 `{uuid}_원본명`)에서 이름을 뽑아 UUID 접두사를 뗀다
      const fileName = el.getAttribute('data-file-name') || stripUuidPrefix(fileNameFromUrl(src));

      const link = document.createElement('a');
      link.href = buildDownloadUrl(src, fileName);
      link.download = fileName;
      link.addEventListener('click', (e) => openOriginalInNativeApp(e, src));
      link.className =
        'inline-flex items-center gap-400 rounded-sm border border-line bg-container-neutral px-200 py-200 transition-colors hover:bg-container-neutral-interaction cursor-pointer';

      link.innerHTML =
        `<span class="flex items-center gap-200">` +
        `<svg width="20" height="16" viewBox="0 0 20 16" fill="none" xmlns="http://www.w3.org/2000/svg" class="text-icon-alternative shrink-0"><path d="M8.59 0.59C8.21 0.21 7.7 0 7.17 0H2C0.9 0 0.00999999 0.9 0.00999999 2L0 14C0 15.1 0.9 16 2 16H18C19.1 16 20 15.1 20 14V4C20 2.9 19.1 2 18 2H10L8.59 0.59Z" fill="currentColor"/></svg>` +
        `<span class="text-text-normal typo-button2 min-w-0 truncate">${fileName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>` +
        `</span>` +
        `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="text-icon-normal shrink-0"><path d="M16.59 9H15V4C15 3.45 14.55 3 14 3H10C9.45 3 9 3.45 9 4V9H7.41C6.52 9 6.07 10.08 6.7 10.71L11.29 15.3C11.68 15.69 12.31 15.69 12.7 15.3L17.29 10.71C17.92 10.08 17.48 9 16.59 9ZM5 19C5 19.55 5.45 20 6 20H18C18.55 20 19 19.55 19 19C19 18.45 18.55 18 18 18H6C5.45 18 5 18.45 5 19Z" fill="currentColor"/></svg>`;

      el.appendChild(link);
    });
  }, [sanitized, ref]);

  const [allImages, setAllImages] = useState<FullscreenImageViewerImage[]>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  // 뷰어를 열 때마다 key 를 바꿔 새 인스턴스로 마운트한다.
  // useImageViewer 의 activeIndex 는 마운트 시점에만 initialIndex 로 초기화되므로,
  // 같은 인스턴스를 재사용하면 이전에 탐색한 인덱스가 남아 다른 이미지가 열린다.
  const [viewerKey, setViewerKey] = useState(0);

  const openViewer = (img: HTMLImageElement) => {
    const src = img.getAttribute('src');
    if (!src || !ref.current) return;
    // 클릭 시점에 렌더된 DOM 에서 이미지 목록 추출 (alt 보정 이후 상태 반영).
    const images = Array.from(ref.current.querySelectorAll<HTMLImageElement>('img[src]')).map(
      (el) => ({
        url: el.getAttribute('src')!,
        alt: el.getAttribute('alt') ?? undefined,
      }),
    );
    const index = images.findIndex((i) => i.url === src);
    if (index === -1) return;
    setAllImages(images);
    setViewerIndex(index);
    setViewerKey((k) => k + 1);
    setViewerOpen(true);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const img = (e.target as HTMLElement).closest<HTMLImageElement>('img[src]');
    if (!img) return;
    openViewer(img);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const img = (e.target as HTMLElement).closest<HTMLImageElement>('img[src]');
    if (!img) return;
    e.preventDefault();
    openViewer(img);
  };

  return (
    <>
      <div
        ref={ref}
        className={cn('self-stretch', expandable && !isExpanded && 'line-clamp-8 overflow-hidden')}
      >
        {/* ProseMirror 클래스를 유지해 globals.css 의 에디터 스타일(.ProseMirror *)이 그대로 적용된다.
            data-image-group 의 CSS 폴백(renderHTML fallback)도 이 셀렉터에 이미 정의되어 있다. */}
        <div
          className={cn(
            'ProseMirror prose-readonly text-text-normal typo-body1 w-full max-w-[900px] self-stretch whitespace-pre-line',
            '[&_img]:cursor-pointer',
            className,
          )}
          dangerouslySetInnerHTML={{ __html: html }}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        />
      </div>
      {expandable && isClamped && !isExpanded && (
        <ExpandButton onExpand={() => setIsExpanded(true)} />
      )}
      <FullscreenImageViewer
        key={viewerKey}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        images={allImages}
        initialIndex={viewerIndex}
        showThumbnails
      />
    </>
  );
}

export { PostCardBody, type PostCardBodyProps };
