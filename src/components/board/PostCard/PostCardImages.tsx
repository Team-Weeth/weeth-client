import { ImageList } from '@/components/board/ImageList/ImageList';
import type { DisplayFile } from '@/types/board';

interface PostCardImagesProps {
  className?: string;
  files: DisplayFile[];
  viewable?: boolean;
  showThumbnails?: boolean;
  priority?: boolean;
  /** 이미지 클릭 시 호출. 목록 카드에서 상세로 이동할 때 사용 */
  onImageClick?: (index: number) => void;
  /** onImageClick 버튼의 접근성 이름 */
  imageButtonLabel?: string;
}

function PostCardImages({
  className,
  files,
  viewable,
  showThumbnails,
  priority,
  onImageClick,
  imageButtonLabel,
}: PostCardImagesProps) {
  if (files.length === 0) return null;
  return (
    <div className={className}>
      <ImageList
        files={files}
        viewable={viewable}
        showThumbnails={showThumbnails}
        priority={priority}
        onImageClick={onImageClick}
        imageButtonLabel={imageButtonLabel}
      />
    </div>
  );
}

export { PostCardImages, type PostCardImagesProps };
