import Image from 'next/image';

import { cn } from '@/lib/cn';

interface ReleaseNoteThumbnailProps {
  className?: string;
  title: string;
  thumbnailUrl: string | null;
  /** 상세 상단처럼 크게 보여줄 때 우선 로드 */
  priority?: boolean;
  /** 백오피스 목록처럼 작게 쓸 때. 기본 이미지에서 제목을 생략한다 */
  compact?: boolean;
  sizes?: string;
}

/** 썸네일이 없으면 브랜드 그라데이션 위에 제목을 얹은 기본 이미지를 보여준다 */
function ReleaseNoteThumbnail({
  className,
  title,
  thumbnailUrl,
  priority,
  compact = false,
  sizes = '(min-width: 1032px) 33vw, (min-width: 696px) 50vw, 100vw',
}: ReleaseNoteThumbnailProps) {
  return (
    <div
      className={cn(
        'from-brand-secondary via-brand-purple to-brand-pink relative flex aspect-[1.91/1] flex-col items-start gap-200 overflow-hidden rounded-lg bg-linear-to-br',
        compact ? 'p-300' : 'p-500',
        className,
      )}
    >
      {thumbnailUrl ? (
        <Image
          src={thumbnailUrl}
          alt=""
          fill
          priority={priority}
          sizes={sizes}
          // 업로드 전 로컬 미리보기(blob:)는 이미지 최적화 서버를 거칠 수 없다
          unoptimized={thumbnailUrl.startsWith('blob:')}
          className="object-cover"
        />
      ) : (
        // 제목은 카드 본문에도 있으므로 보조기기에는 한 번만 읽히게 숨긴다
        <div aria-hidden className="flex flex-col items-start gap-200">
          <span className="typo-caption2 text-text-inverse rounded-full border border-current px-200 py-[2px]">
            Updates
          </span>
          {!compact && <p className="typo-sub2 text-text-inverse line-clamp-2">{title}</p>}
        </div>
      )}
    </div>
  );
}

export { ReleaseNoteThumbnail, type ReleaseNoteThumbnailProps };
