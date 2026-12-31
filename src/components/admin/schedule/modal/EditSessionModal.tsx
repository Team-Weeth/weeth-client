'use client';

import { useRef } from 'react';
import { resolveSessionEditContext } from '@/utils/admin/scheduleFormUtils';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';
import { EditModalShell } from './EditModalShell';
import { EditSessionModalContent } from './EditSessionModalContent';
import { EditSessionModalLoading } from './EditSessionModalLoading';

interface EditSessionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: AdminSession | AdminSessionGroup;
  /**
   * 반복 그룹의 자식 세션을 수정할 때 부모 그룹 컨텍스트.
   * 전달되면 isRecurring=true로 처리되어 스코프 다이얼로그가 표시된다.
   */
  parentGroup?: AdminSessionGroup;
}

function EditSessionModal({ open, onOpenChange, target, parentGroup }: EditSessionModalProps) {
  const {
    sessionId,
    isChildOfRecurringGroup,
    isRecurring,
    groupId,
    recurrenceType,
    canChangeRecurrenceType,
  } = resolveSessionEditContext(target, parentGroup);
  const hasChangesRef = useRef(false);
  const requestCloseRef = useRef<(() => void) | null>(null);

  const handleClose = () => onOpenChange(false);

  return (
    <EditModalShell
      open={open}
      onOpenChange={onOpenChange}
      scheduleId={sessionId}
      scheduleType="SESSION"
      hasChangesRef={hasChangesRef}
      requestCloseRef={requestCloseRef}
      fallback={<EditSessionModalLoading onClose={handleClose} />}
    >
      {sessionId === null ? (
        <EditSessionModalLoading onClose={handleClose} />
      ) : (
        <EditSessionModalContent
          sessionId={sessionId}
          isRecurring={isRecurring}
          isChildOfRecurringGroup={isChildOfRecurringGroup}
          canChangeRecurrenceType={canChangeRecurrenceType}
          groupId={groupId}
          recurrenceType={recurrenceType}
          onClose={handleClose}
          hasChangesRef={hasChangesRef}
          requestCloseRef={requestCloseRef}
        />
      )}
    </EditModalShell>
  );
}

export { EditSessionModal, type EditSessionModalProps };
