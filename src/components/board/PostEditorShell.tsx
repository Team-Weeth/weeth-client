'use client';

import dynamic from 'next/dynamic';
import { useEffect, type ReactNode } from 'react';

import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { useNavigationGuard } from '@/hooks/useNavigationGuard';
import { hasPostChanges } from '@/lib/board/postDraft';
import { cn } from '@/lib/cn';
import { usePostStore } from '@/stores/usePostStore';
import type { OwnerType } from '@/lib/apis/file';

import { BoundTitleInput } from './BoundTitleInput';

const Editor = dynamic(() => import('./Editor'), { ssr: false });

interface PostEditorShellProps {
  header: ReactNode;
  initialContent?: string;
  align?: 'start' | 'center';
  /** 본문 업로드 파일의 소유 타입. 기본 'POST' */
  ownerType?: OwnerType;
  /** 복원된 본문. 값이 생기면 에디터를 새로 마운트해 반영 */
  draftContent?: string;
  /** 이탈 확인 시 보존본 삭제. 전달하면 입력값이 보존되는 화면으로 간주 */
  onDiscardDraft?: () => void;
}

/**
 * 게시글 작성/수정 페이지 공통 레이아웃 Shell
 */
function PostEditorShell({
  header,
  initialContent,
  align = 'start',
  ownerType,
  draftContent,
  onDiscardDraft,
}: PostEditorShellProps) {
  const board = usePostStore((s) => s.board);
  const title = usePostStore((s) => s.title);
  const content = usePostStore((s) => s.content);
  const files = usePostStore((s) => s.files);
  const snapshot = usePostStore((s) => s._snapshot);

  const { open, onConfirm, onCancel, allowNavigation } = useNavigationGuard({
    enabled: hasPostChanges({ board, title, content, files, _snapshot: snapshot }),
    isDraftPreserved: !!onDiscardDraft,
  });

  useEffect(() => {
    usePostStore.getState().setAllowNavigation(allowNavigation);
    return () => usePostStore.getState().setAllowNavigation(null);
  }, [allowNavigation]);

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-[1000px] flex-1 flex-col gap-400 p-450',
        // 본문 왼쪽 바깥의 블록 추가 버튼(BlockAddMenu)이 화면 밖으로 잘리지 않도록 여백 확보
        'min-[1001px]:max-[1072px]:pl-800',
        align === 'center' ? 'items-center' : 'items-start',
      )}
    >
      {header}
      <div className="flex w-full flex-1 flex-col items-start">
        <BoundTitleInput />
        <div className="flex w-full flex-1 flex-col gap-200 rounded-lg p-100">
          <Editor
            key={draftContent === undefined ? 'initial' : 'draft'}
            initialContent={draftContent ?? initialContent}
            ownerType={ownerType}
          />
        </div>
      </div>

      <AlertDialog
        open={open}
        status="danger"
        onOpenChange={(isOpen) => {
          if (!isOpen) onCancel();
        }}
        title="변경 사항이 저장되지 않았어요"
        description={'지금 나가면 작성 중인 내용이 사라집니다.\n계속하시겠어요?'}
      >
        <AlertDialogAction
          onClick={() => {
            onDiscardDraft?.();
            onConfirm();
          }}
        >
          나가기
        </AlertDialogAction>
        <AlertDialogCancel onClick={onCancel}>계속 작성</AlertDialogCancel>
      </AlertDialog>
    </div>
  );
}

export { PostEditorShell, type PostEditorShellProps };
