'use client';

import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { CreateGeneralScheduleForm } from '@/components/admin/schedule/modal/CreateGeneralScheduleForm';
import { CreateSessionScheduleForm } from '@/components/admin/schedule/modal/CreateSessionScheduleForm';
import { useTourContext } from '@/hooks/tour/useTourContext';
import {
  SCHEDULE_MODAL_CONTENT_CLASS,
  SCHEDULE_MODAL_MOTION_CLASS,
} from '@/components/admin/schedule/modal/constants';
import type { ScheduleType } from '@/types/admin/schedule';

interface CreateScheduleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cardinalNumber: number | null;
  activeTab: ScheduleType;
}

function CreateScheduleModal({
  open,
  onOpenChange,
  cardinalNumber,
  activeTab,
}: CreateScheduleModalProps) {
  const hasChangesRef = useRef(false);
  const requestCloseRef = useRef<(() => void) | null>(null);
  const handleClose = () => onOpenChange(false);
  useTourContext('session-create', open && activeTab === 'SESSION');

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
        <DialogTitle className="sr-only">일정 생성</DialogTitle>
        {activeTab === 'SESSION' ? (
          <CreateSessionScheduleForm
            onClose={handleClose}
            hasChangesRef={hasChangesRef}
            requestCloseRef={requestCloseRef}
          />
        ) : (
          <CreateGeneralScheduleForm
            cardinalNumber={cardinalNumber}
            onClose={handleClose}
            hasChangesRef={hasChangesRef}
            requestCloseRef={requestCloseRef}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export { CreateScheduleModal, type CreateScheduleModalProps };
