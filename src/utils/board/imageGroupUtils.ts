import type { Transaction } from '@tiptap/pm/state';
import type { NodeViewProps } from '@tiptap/react';
import type { GroupImage } from '@/components/board/Editor/extensions/ImageGroup/ImageGroup';

export const SUB_DRAG_TYPE = 'application/x-image-sub-drag';

// gap-200 = 8px, 에디터와 상세 본문([data-image-group])이 함께 쓰는 이미지 간 간격
export const IMAGE_GROUP_GAP = 8;

export interface ViewLike {
  state: {
    doc: { nodeAt: (pos: number) => ReturnType<NodeViewProps['editor']['state']['doc']['nodeAt']> };
    tr: NodeViewProps['editor']['state']['tr'];
    schema: NodeViewProps['editor']['state']['schema'];
  };
  dispatch: (tr: Transaction) => void;
}

/** imageGroup 노드에서 이미지 1장을 제거. 결과가 0장이면 노드 삭제, 1장이면 inlineImage로 변환. */
export function removeImageFromGroup(view: ViewLike, groupPos: number, imageIdx: number) {
  const groupNode = view.state.doc.nodeAt(groupPos);
  if (!groupNode || groupNode.type.name !== 'imageGroup') return;

  const images = [...(groupNode.attrs.images as GroupImage[])];
  images.splice(imageIdx, 1);

  if (images.length === 0) {
    view.dispatch(view.state.tr.delete(groupPos, groupPos + groupNode.nodeSize));
  } else if (images.length === 1) {
    const img = images[0];
    const inlineImageNode = view.state.schema.nodes.inlineImage.create({
      src: img.src,
      alt: img.alt,
      width: img.width,
      uploadId: img.uploadId,
      uploading: img.uploading,
    });
    view.dispatch(
      view.state.tr.replaceWith(groupPos, groupPos + groupNode.nodeSize, inlineImageNode),
    );
  } else {
    view.dispatch(view.state.tr.setNodeMarkup(groupPos, undefined, { ...groupNode.attrs, images }));
  }
}
