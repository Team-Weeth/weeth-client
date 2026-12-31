'use client';

import { useState } from 'react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { cn } from '@/lib/cn';
import { AlertDialogPortal, AlertDialogOverlay } from '@/components/ui/alert-dialog';
import { ScheduleDetailContent } from '@/components/ui/schedule/ScheduleDetailContent';
import { CalendarAttendeeListContent } from '@/components/calendar/CalendarAttendeeListContent';
import { CalendarModalFooter } from '@/components/calendar/CalendarModalFooter';
import { AdminScheduleDetailActions } from '@/components/admin/schedule/modal/AdminScheduleDetailActions';
import {
  ScheduleDetailErrorNotice,
  type ScheduleDetailErrorNoticeProps,
} from '@/components/admin/schedule/modal/ScheduleDetailErrorNotice';
import { ScheduleMemberModals } from '@/components/admin/schedule/modal/ScheduleMemberModals';
import { useScheduleMemberDetail } from '@/hooks/admin/useScheduleMemberDetail';
import { useAdminScheduleDetailQuery } from '@/hooks/queries/admin/useAdminScheduleDetailQuery';
import type { Schedule } from '@/types/admin/schedule';

interface AdminScheduleDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: Schedule;
  onEdit: (schedule: Schedule) => void;
  onDelete: (schedule: Schedule) => void;
  /** 수정·삭제를 진행하지 못한 이유와 재시도. 없으면 표시하지 않음 */
  actionError?: ScheduleDetailErrorNoticeProps | null;
}

function AdminScheduleDetailModal({
  open,
  onOpenChange,
  schedule,
  onEdit,
  onDelete,
  actionError,
}: AdminScheduleDetailModalProps) {
  const [attendeeListOpen, setAttendeeListOpen] = useState(false);

  // 닫힌 뒤에도 마운트가 유지되므로 다시 열 때 첫 화면(상세)으로 초기화
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setAttendeeListOpen(false);
  }

  const { detail, isLoading, isError, isFetching, refetch } = useAdminScheduleDetailQuery(
    schedule,
    {
      enabled: open,
    },
  );

  // 안내는 한 번에 하나만 표시. 둘 다 실패하면 방금 누른 동작을 우선하고, 다시 시도할 때 상세도 함께 재조회
  const detailError = isError ? { onRetry: refetch, isRetrying: isFetching } : null;
  const errorNotice =
    actionError && detailError
      ? {
          ...actionError,
          onRetry: () => {
            actionError.onRetry();
            detailError.onRetry();
          },
        }
      : (actionError ?? detailError);

  const { member, openMember, closeMember } = useScheduleMemberDetail();

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) closeMember();
    onOpenChange(nextOpen);
  };
  const handleClose = () => handleOpenChange(false);

  return (
    <>
      <AlertDialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
        <AlertDialogPortal animateExit>
          <AlertDialogOverlay onClick={handleClose} className="motion-reduce:animate-none!" />
          <AlertDialogPrimitive.Content
            className={cn(
              'bg-background border-line border',
              'data-[state=open]:animate-in data-[state=closed]:animate-out',
              'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
              'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
              'fixed top-1/2 left-1/2 z-[80] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2',
              attendeeListOpen ? 'w-[688px]' : 'w-[600px]',
              'flex flex-col rounded-lg duration-200 motion-reduce:animate-none!',
              '[box-shadow:var(--shadow-dialog)]',
            )}
          >
            <AlertDialogPrimitive.Title className="sr-only">
              {attendeeListOpen ? '참석자 목록' : detail.title}
            </AlertDialogPrimitive.Title>
            {attendeeListOpen ? (
              <CalendarAttendeeListContent
                attendees={detail.attendees ?? []}
                onBack={() => setAttendeeListOpen(false)}
                onMemberClick={openMember}
              />
            ) : (
              <ScheduleDetailContent
                schedule={detail}
                isDetailLoading={isLoading}
                onViewAttendees={() => setAttendeeListOpen(true)}
                onMemberClick={openMember}
                onClose={handleClose}
                footer={
                  <>
                    {errorNotice && (
                      <ScheduleDetailErrorNotice className="mx-700 mb-400" {...errorNotice} />
                    )}
                    <CalendarModalFooter>
                      <AdminScheduleDetailActions
                        onEdit={() => {
                          closeMember();
                          onEdit(schedule);
                        }}
                        onDelete={() => {
                          closeMember();
                          onDelete(schedule);
                        }}
                      />
                    </CalendarModalFooter>
                  </>
                }
              />
            )}
          </AlertDialogPrimitive.Content>
        </AlertDialogPortal>
      </AlertDialogPrimitive.Root>

      <ScheduleMemberModals member={open ? member : null} onClose={closeMember} />
    </>
  );
}

export { AdminScheduleDetailModal, type AdminScheduleDetailModalProps };
