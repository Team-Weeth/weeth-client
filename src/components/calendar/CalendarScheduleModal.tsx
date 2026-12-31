'use client';

import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { cn } from '@/lib/cn';
import { AlertDialogPortal, AlertDialogOverlay } from '@/components/ui/alert-dialog';
import {
  CalendarScheduleDetailError,
  type CalendarScheduleDetailErrorProps,
} from '@/components/calendar/CalendarScheduleDetailError';
import { CalendarScheduleDetailContent } from '@/components/calendar/CalendarScheduleDetailContent';
import { CalendarAttendeeListContent } from '@/components/calendar/CalendarAttendeeListContent';
import { CalendarScheduleDetailContentSkeleton } from '@/components/calendar/skeleton/CalendarScheduleDetailContentSkeleton';
import { useCalendarAttendeeListOpen, useCalendarActions } from '@/stores/useCalendarStore';
import type { AttendeeInfo, ScheduleDetail } from '@/types/calendar';

interface CalendarScheduleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: ScheduleDetail | null;
  clubId?: string | null;
  onShare?: () => void;
  onMemberClick?: (member: AttendeeInfo) => void;
  isLoading?: boolean;
  /** 상세 조회에 실패했을 때의 안내 정보. 실패하지 않았으면 null */
  error?: Omit<CalendarScheduleDetailErrorProps, 'onClose' | 'className'> | null;
}

function CalendarScheduleModal({
  open,
  onOpenChange,
  schedule,
  clubId,
  onShare,
  onMemberClick,
  isLoading,
  error,
}: CalendarScheduleModalProps) {
  const attendeeListOpen = useCalendarAttendeeListOpen();
  const { openAttendeeList, closeAttendeeList } = useCalendarActions();

  if (!schedule) return null;

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPortal>
        <AlertDialogOverlay onClick={() => onOpenChange(false)} />
        <AlertDialogPrimitive.Content
          className={cn(
            'bg-background border-line border',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            'fixed top-1/2 left-1/2 z-[80] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2',
            attendeeListOpen ? 'w-[688px]' : 'w-[600px]',
            'flex flex-col rounded-lg duration-200',
            '[box-shadow:var(--shadow-dialog)]',
          )}
        >
          <AlertDialogPrimitive.Title className="sr-only">
            {attendeeListOpen ? '참석자 목록' : schedule.title || '일정 상세'}
          </AlertDialogPrimitive.Title>
          {attendeeListOpen ? (
            <CalendarAttendeeListContent
              attendees={schedule.attendees ?? []}
              onBack={closeAttendeeList}
              onMemberClick={onMemberClick}
            />
          ) : isLoading ? (
            <CalendarScheduleDetailContentSkeleton />
          ) : error ? (
            <CalendarScheduleDetailError {...error} onClose={() => onOpenChange(false)} />
          ) : (
            <CalendarScheduleDetailContent
              schedule={schedule}
              clubId={clubId}
              onClose={() => onOpenChange(false)}
              onShare={onShare}
              onViewAttendees={openAttendeeList}
              onMemberClick={onMemberClick}
            />
          )}
        </AlertDialogPrimitive.Content>
      </AlertDialogPortal>
    </AlertDialogPrimitive.Root>
  );
}

export { CalendarScheduleModal, type CalendarScheduleModalProps };
