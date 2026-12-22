'use client';

import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import DOMPurify from 'isomorphic-dompurify';
import { cn } from '@/lib/cn';
import { stripUuidPrefix } from '@/lib/board';
import { fileNameFromUrl } from '@/lib/board/fileUrl';
import { useLineClamp } from '@/hooks/useLineClamp';
import { FileList } from '@/components/board/FileList';
import type { FullscreenImageViewerImage } from '@/components/ui/FullscreenImageViewer';
import type { DisplayFile } from '@/types/board';

const FullscreenImageViewer = dynamic(
  () =>
    import('@/components/ui/FullscreenImageViewer').then((mod) => ({
      default: mod.FullscreenImageViewer,
    })),
  { ssr: false },
);

import { ExpandButton } from './ExpandButton';

interface BodyAttachment {
  el: HTMLElement;
  file: DisplayFile;
}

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
  // dangerouslySetInnerHTML 객체가 렌더마다 새로 만들어지면 React가 innerHTML을 다시 써서
  // effect가 붙인 DOM(이미지 role/tabindex, 첨부 FileList portal 대상)이 지워진다.
  // React Compiler가 꺼진 환경(Jest 등)에서도 같은 객체를 유지하도록 html 기준으로 고정한다.
  const innerHtml = useMemo(() => ({ __html: html }), [html]);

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

  // 에디터의 이미지 묶음은 비율대로 너비를 나눠 높이를 맞추므로, 상세에서도 이미지 비율을 flex-grow로 지정
  useEffect(() => {
    if (!ref.current) return;
    ref.current
      .querySelectorAll<HTMLImageElement>('[data-image-group] figure img')
      .forEach((img) => {
        const figure = img.closest('figure');
        const applyRatio = () => {
          if (!figure || !img.naturalWidth || !img.naturalHeight) return;
          // flex-grow 합이 1보다 작으면 줄이 다 차지 않으므로 100배
          figure.style.flexGrow = String((img.naturalWidth / img.naturalHeight) * 100);
        };
        applyRatio();
        img.addEventListener('load', applyRatio, { once: true });
      });
  }, [sanitized, ref]);

  // 문법 강조 라이브러리는 코드 블록이 있는 글에서만 불러와 상세 번들에서 제외
  useEffect(() => {
    const root = ref.current;
    if (!root?.querySelector('pre > code')) return;
    let cancelled = false;
    void import('@/lib/board/highlightCodeBlocks').then(({ highlightCodeBlocks }) => {
      if (!cancelled) highlightCodeBlocks(root);
    });
    return () => {
      cancelled = true;
    };
  }, [sanitized, ref]);

  // Tiptap FileAttachment 노드는 빈 <div data-file-attachment>로 직렬화된다.
  // 에디터 밖(읽기 모드)에서는 NodeView가 동작하지 않으므로, 각 자리에 FileList를 portal로 렌더링해
  // 하단·댓글 첨부와 같은 컴포넌트(디자인·원본명 다운로드·앱 처리)를 쓴다.
  const [attachments, setAttachments] = useState<BodyAttachment[]>([]);
  useEffect(() => {
    if (!ref.current) return;
    const found = Array.from(
      ref.current.querySelectorAll<HTMLDivElement>('div[data-file-attachment]'),
    ).flatMap((el, index): BodyAttachment[] => {
      const src = el.getAttribute('data-src');
      if (!src) return [];
      // data-file-name은 업로드한 원본 파일명이라 그대로 쓴다.
      // 없을 때만 주소(저장 키 `{uuid}_원본명`)에서 이름을 뽑아 UUID 접두사를 뗀다
      const fileName = el.getAttribute('data-file-name') || stripUuidPrefix(fileNameFromUrl(src));
      return [{ el, file: { id: `body-attachment-${index}`, fileName, fileUrl: src } }];
    });
    // 외부 DOM(dangerouslySetInnerHTML 결과)에서 portal 대상을 찾아 동기화한다
    setAttachments(found);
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
          dangerouslySetInnerHTML={innerHtml}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        />
      </div>
      {attachments.map(({ el, file }) => createPortal(<FileList files={[file]} />, el, file.id))}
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
