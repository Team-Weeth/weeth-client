'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { CalendarMobileScheduleDetailContent } from '@/components/calendar/CalendarMobileScheduleDetailContent';
import { CalendarAttendeeListContent } from '@/components/calendar/CalendarAttendeeListContent';
import { CalendarMobileScheduleDetailContentSkeleton } from '@/components/calendar/skeleton/CalendarMobileScheduleDetailContentSkeleton';
import { AdminScheduleMobileBackHeader } from '@/components/admin/schedule/general/AdminScheduleMobileBackHeader';
import { AdminScheduleDetailActions } from '@/components/admin/schedule/modal/AdminScheduleDetailActions';
import {
  ScheduleDetailErrorNotice,
  type ScheduleDetailErrorNoticeProps,
} from '@/components/admin/schedule/modal/ScheduleDetailErrorNotice';
import { ScheduleMemberModals } from '@/components/admin/schedule/modal/ScheduleMemberModals';
import { useScheduleMemberDetail } from '@/hooks/admin/useScheduleMemberDetail';
import { useAdminScheduleDetailQuery } from '@/hooks/queries/admin/useAdminScheduleDetailQuery';
import { CONTENT_FADE_IN_CLASS } from '@/constants/admin/motion.constants';
import { ADMIN_DEFAULT_TYPO } from '@/constants/admin/typography.constants';
import type { Schedule } from '@/types/admin/schedule';

interface AdminScheduleMobileDetailViewProps {
  schedule: Schedule;
  onBack: () => void;
  onEdit: (schedule: Schedule) => void;
  onDelete: (schedule: Schedule) => void;
  /** 수정·삭제를 진행하지 못한 이유와 재시도. 없으면 표시하지 않음 */
  actionError?: ScheduleDetailErrorNoticeProps | null;
}

/** 모바일 일정 관리의 [일정 상세]·[참석자 목록] 화면. 사용자 캘린더 모바일 화면과 같은 UI에 수정·삭제 버튼을 더한다. */
function AdminScheduleMobileDetailView({
  schedule,
  onBack,
  onEdit,
  onDelete,
  actionError,
}: AdminScheduleMobileDetailViewProps) {
  const [attendeeListOpen, setAttendeeListOpen] = useState(false);
  const { clubId, detail, isLoading, isError, isFetching, refetch } =
    useAdminScheduleDetailQuery(schedule);
  const { member, openMember, closeMember } = useScheduleMemberDetail();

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

  const memberModals = <ScheduleMemberModals member={member} onClose={closeMember} />;

  if (attendeeListOpen) {
    return (
      <div
        key="attendees"
        className={cn('bg-background flex h-full flex-col', CONTENT_FADE_IN_CLASS)}
      >
        <AdminScheduleMobileBackHeader
          title="참석자 목록"
          onBack={() => setAttendeeListOpen(false)}
        />
        <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <CalendarAttendeeListContent
            attendees={detail.attendees ?? []}
            onBack={() => setAttendeeListOpen(false)}
            onMemberClick={openMember}
          />
        </div>
        {memberModals}
      </div>
    );
  }

  return (
    <div key="detail" className={cn('bg-background flex h-full flex-col', CONTENT_FADE_IN_CLASS)}>
      <AdminScheduleMobileBackHeader title="일정 상세" onBack={onBack} />

      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {isLoading ? (
          <CalendarMobileScheduleDetailContentSkeleton />
        ) : (
          <CalendarMobileScheduleDetailContent
            schedule={detail}
            clubId={clubId}
            onViewAttendees={() => setAttendeeListOpen(true)}
            onMemberClick={openMember}
            // 디자인은 default Body2(14px). 어드민 영역의 typo-body2는 13px이다.
            valueTypography={ADMIN_DEFAULT_TYPO.body2}
          />
        )}
      </div>

      {/* 설명이 길어도 누른 버튼 근처에서 바로 보이도록 스크롤 영역 밖에 배치 */}
      {errorNotice && (
        <ScheduleDetailErrorNotice className="mx-450 mt-300 shrink-0" {...errorNotice} />
      )}
      <AdminScheduleDetailActions
        onEdit={() => onEdit(schedule)}
        onDelete={() => onDelete(schedule)}
        className="bg-background shrink-0 px-450 pt-300 pb-800"
      />
      {memberModals}
    </div>
  );
}

export { AdminScheduleMobileDetailView, type AdminScheduleMobileDetailViewProps };
