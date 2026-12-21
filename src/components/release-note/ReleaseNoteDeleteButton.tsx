'use client';

import { useState, useTransition } from 'react';

import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/Button';
import { deleteReleaseNote } from '@/lib/actions/releaseNote';
import { toastError, toastSuccess } from '@/stores/useToastStore';

interface ReleaseNoteDeleteButtonProps {
  className?: string;
  noteId: number;
}

function ReleaseNoteDeleteButton({ className, noteId }: ReleaseNoteDeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = (event: React.MouseEvent) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        await deleteReleaseNote(noteId);
        toastSuccess('삭제했어요.');
        setOpen(false);
      } catch (error) {
        console.error('[release-note] delete failed', error);
        toastError('삭제하지 못했어요. 잠시 후 다시 시도해주세요.');
      }
    });
  };

  return (
    <>
      <Button variant="tertiary" size="sm" className={className} onClick={() => setOpen(true)}>
        삭제
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={setOpen}
        status="danger"
        title="이 릴리즈 노트를 삭제하시겠어요?"
        description="삭제된 노트는 복구할 수 없고, 공개 페이지에서도 바로 사라져요."
      >
        <AlertDialogAction
          disabled={isPending}
          onClick={handleConfirm}
          className="text-text-inverse"
        >
          삭제
        </AlertDialogAction>
        <AlertDialogCancel disabled={isPending}>취소</AlertDialogCancel>
      </AlertDialog>
    </>
  );
}

export { ReleaseNoteDeleteButton, type ReleaseNoteDeleteButtonProps };
