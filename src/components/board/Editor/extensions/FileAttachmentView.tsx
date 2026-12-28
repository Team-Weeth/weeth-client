'use client';

import { NodeViewWrapper } from '@tiptap/react';
import type { NodeViewProps } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { cn } from '@/lib/cn';
import { buildDownloadUrl, openOriginalInNativeApp } from '@/lib/download';
import { stripUuidPrefix } from '@/lib/board';
import { fileNameFromUrl } from '@/lib/board/fileUrl';
import FolderIcon from '@/assets/icons/folder.svg';
import DownloadIcon from '@/assets/icons/download.svg';
import DeleteIcon from '@/assets/icons/delete.svg';
import { Icon } from '@/components/ui/Icon';
import { GapZone } from './GapZone';
import { useAdjacentNodes } from '@/hooks/board/useAdjacentNodes';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileAttachmentView({ node, deleteNode, editor, getPos }: NodeViewProps) {
  const { src, fileName: rawFileName, fileSize, uploading } = node.attrs;
  // 노드의 fileName은 업로드한 원본 파일명. 없을 때만 저장 키에서 UUID 접두사를 뗀 이름을 쓴다
  const fileName: string = rawFileName || (src ? stripUuidPrefix(fileNameFromUrl(src)) : '');
  const isEditable = editor.isEditable;
  const { nodeBefore, nodeAfter } = useAdjacentNodes(editor, getPos, node.nodeSize);

  const handleInsertBefore = () => {
    if (nodeBefore?.isTextblock) return;
    const p = getPos();
    const { state } = editor;
    const paragraph = state.schema.nodes.paragraph.create();
    const tr = state.tr.insert(p, paragraph);
    tr.setSelection(TextSelection.near(tr.doc.resolve(p + 1)));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  const handleInsertAfter = () => {
    if (nodeAfter?.isTextblock) return;
    const p = getPos();
    const insertAt = p + node.nodeSize;
    const { state } = editor;
    const paragraph = state.schema.nodes.paragraph.create();
    const tr = state.tr.insert(insertAt, paragraph);
    tr.setSelection(TextSelection.near(tr.doc.resolve(insertAt + 1)));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  const content = (
    <div
      className={cn(
        'border-line bg-container-neutral hover:bg-container-neutral-interaction inline-flex items-center gap-400 rounded-sm border px-200 py-200 transition-colors',
        isEditable && 'cursor-grab',
        uploading && 'opacity-60',
      )}
      data-drag-handle
      data-block-body
    >
      <div className="flex items-center gap-200">
        <Icon src={FolderIcon} size={20} className="text-icon-alternative shrink-0" />
        <span className="text-text-normal typo-button2 min-w-0 truncate">{fileName}</span>
        <span className="text-text-alternative typo-caption2 shrink-0">
          {formatFileSize(fileSize)}
        </span>
      </div>

      {isEditable ? (
        <button
          type="button"
          onClick={deleteNode}
          aria-label={`${fileName} 삭제`}
          className="text-state-error hover:text-state-error/80 flex shrink-0 cursor-pointer items-center"
        >
          <Icon src={DeleteIcon} size={16} />
        </button>
      ) : (
        !uploading && <Icon src={DownloadIcon} size={24} className="text-icon-normal" />
      )}
    </div>
  );

  return (
    <NodeViewWrapper className="w-full">
      {!nodeBefore?.isTextblock && (
        <GapZone isEditable={isEditable} onInsert={handleInsertBefore} />
      )}

      <div className="my-200">
        {isEditable || uploading ? (
          content
        ) : (
          <a
            href={buildDownloadUrl(src, fileName)}
            download={fileName}
            onClick={(e) => openOriginalInNativeApp(e, src)}
            className="inline-flex"
          >
            {content}
          </a>
        )}
      </div>

      {!nodeAfter?.isTextblock && <GapZone isEditable={isEditable} onInsert={handleInsertAfter} />}
    </NodeViewWrapper>
  );
}

export { FileAttachmentView };
