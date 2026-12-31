'use client';

import type { ReactNode, RefObject } from 'react';

import { cn } from '@/lib/cn';
import AdminCloseIcon from '@/assets/icons/admin/ic_admin_close.svg';
import { ModalIconButton } from '@/components/admin/modal/ModalIconButton';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ScheduleEditBoundary } from '@/components/admin/schedule/modal/ScheduleEditBoundary';
import {
  SCHEDULE_MODAL_CONTENT_CLASS,
  SCHEDULE_MODAL_MOTION_CLASS,
} from '@/components/admin/schedule/modal/constants';
import { SCHEDULE_TYPE_LABEL } from '@/constants/admin/schedule.constants';
import type { ScheduleType } from '@/types/admin/schedule';

interface EditModalShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 수정할 일정이 정해지지 않았으면 null */
  scheduleId: number | null;
  scheduleType: ScheduleType;
  /** 닫기 시 변경사항 폐기 확인이 필요한지 외부에서 알려주는 ref */
  hasChangesRef: RefObject<boolean>;
  /** 외부 트리거(닫기 버튼 등)가 모달 닫기 흐름을 가로챌 수 있도록 하는 ref */
  requestCloseRef: RefObject<(() => void) | null>;
  /** Suspense fallback (보통 모달 셸 자체 헤더와 닫기 버튼을 포함한 로딩 뷰) */
  fallback: ReactNode;
  /** Suspense 경계 안에서 fetch + 폼을 그리는 실제 컨텐츠 */
  children: ReactNode;
}

/**
 * EditScheduleModal/EditSessionModal이 공유하는 Dialog 셸.
 * - 외부 닫기 트리거 가로채기 (`requestCloseRef`)
 * - 변경사항 있을 때 outside-pointer-down 막기 (`hasChangesRef`)
 * - Suspense 경계 (children이 detail fetch에 useSuspenseQuery 사용)
 */
function EditModalShell({
  open,
  onOpenChange,
  scheduleId,
  scheduleType,
  hasChangesRef,
  requestCloseRef,
  fallback,
  children,
}: EditModalShellProps) {
  const handleClose = () => onOpenChange(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) return;
        if (requestCloseRef.current) requestCloseRef.current();
        else handleClose();
      }}
    >
      <DialogContent
        className={cn(SCHEDULE_MODAL_CONTENT_CLASS, SCHEDULE_MODAL_MOTION_CLASS)}
        overlayClassName={SCHEDULE_MODAL_MOTION_CLASS}
        showCloseButton={false}
        adminMobileFullscreen={false}
        animateExit
        onPointerDownOutside={(e) => {
          if (hasChangesRef.current) e.preventDefault();
        }}
      >
        <DialogTitle className="sr-only">일정 수정</DialogTitle>
        <ScheduleEditBoundary
          scheduleId={scheduleId}
          scheduleType={scheduleType}
          fallback={fallback}
          renderError={(notice) => (
            <>
              <div className="bg-background flex h-[96px] shrink-0 items-center justify-between pr-[10px] pl-700">
                <h2 className="typo-h3 text-text-normal m-0">
                  {SCHEDULE_TYPE_LABEL[scheduleType]} 수정
                </h2>
                <ModalIconButton icon={AdminCloseIcon} label="닫기" onClick={handleClose} />
              </div>
              {notice}
            </>
          )}
        >
          {children}
        </ScheduleEditBoundary>
      </DialogContent>
    </Dialog>
  );
}

export { EditModalShell, type EditModalShellProps };
