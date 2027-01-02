import Image from 'next/image';

import DefaultThumbnail1 from '@/assets/image/release/ReleaseNoteThumbnail_1.webp';
import DefaultThumbnail2 from '@/assets/image/release/ReleaseNoteThumbnail_2.webp';
import DefaultThumbnail3 from '@/assets/image/release/ReleaseNoteThumbnail_3.webp';
import { cn } from '@/lib/cn';
import { formatReleaseNoteThumbnailDate } from '@/lib/releaseNote';

const DEFAULT_THUMBNAILS = [DefaultThumbnail1, DefaultThumbnail2, DefaultThumbnail3];

interface ReleaseNoteThumbnailProps {
  className?: string;
  /** 기본 이미지 3장 중 하나를 고르는 기준. 목록과 상세에서 같은 이미지가 보이도록 노트 id 를 쓴다 */
  noteId?: number;
  title: string;
  /** 기본 이미지에 "YYYY년 M월 D일 업데이트 소식"으로 얹을 날짜 (ISO) */
  date: string | null;
  thumbnailUrl: string | null;
  /** 상세 상단처럼 크게 보여줄 때 우선 로드 */
  priority?: boolean;
  /** 백오피스 목록처럼 작게 쓸 때. 기본 이미지에서 문구를 생략한다 */
  compact?: boolean;
  sizes?: string;
}

function getDefaultThumbnail(noteId: number | undefined) {
  if (noteId === undefined) return DEFAULT_THUMBNAILS[0];
  return DEFAULT_THUMBNAILS[Math.abs(noteId) % DEFAULT_THUMBNAILS.length];
}

/** 썸네일이 없으면 기본 이미지 3장을 번갈아 쓰고, 그 위에 날짜와 제목을 얹는다 */
function ReleaseNoteThumbnail({
  className,
  noteId,
  title,
  date,
  thumbnailUrl,
  priority,
  compact = false,
  sizes = '(min-width: 1032px) 33vw, (min-width: 696px) 50vw, 100vw',
}: ReleaseNoteThumbnailProps) {
  return (
    <div
      className={cn(
        'bg-container-neutral-alternative @container relative aspect-[1.91/1] overflow-hidden rounded-sm',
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
          unoptimized={thumbnailUrl.startsWith('blob:')}
          className="object-cover"
        />
      ) : (
        <>
          <Image
            src={getDefaultThumbnail(noteId)}
            alt=""
            fill
            priority={priority}
            sizes={sizes}
            className="object-cover"
          />
          {!compact && (
            // 여백·간격은 피그마 프레임(1650×864) 기준 px 를 썸네일 폭 비율(cqw)로 환산한 값
            // 제목은 카드 본문에도 있으므로 보조기기에는 한 번만 읽히게 숨긴다
            // 글자색은 배경 이미지가 고정이라 다크 모드와 무관하게 흰색으로 고정
            <div
              aria-hidden
              className="relative flex max-w-[60cqw] flex-col gap-[1.94cqw] pt-[3.64cqw] pl-[6.06cqw] text-white"
            >
              <p className="typo-release-date">{formatReleaseNoteThumbnailDate(date)}</p>
              <p className="typo-release-title line-clamp-2 break-keep">{title}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export { ReleaseNoteThumbnail, type ReleaseNoteThumbnailProps };
