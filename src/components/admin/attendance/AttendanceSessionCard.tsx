'use client';

import { useState } from 'react';

import { useAdminAttendance, useUpdateAttendanceStatus } from '@/hooks/queries/admin';

import { AttendanceCard } from './AttendanceCard';
import type { AttendanceEdit } from './useAttendanceCard';

interface AttendanceSessionCardProps {
  sessionId: number;
  date: string;
  title: string;
  isCurrentWeek?: boolean;
  defaultExpanded?: boolean;
  initialEdits?: AttendanceEdit[];
  onEditsChange?: (sessionId: number, edits: AttendanceEdit[]) => void;
}

function AttendanceSessionCard({
  sessionId,
  date,
  title,
  isCurrentWeek,
  defaultExpanded = false,
  initialEdits,
  onEditsChange,
}: AttendanceSessionCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded || !!initialEdits?.length);
  const { data: members = [], isLoading } = useAdminAttendance(sessionId, { enabled: expanded });
  const { mutateAsync, isPending } = useUpdateAttendanceStatus(sessionId);

  const handleEditsChange = (edits: AttendanceEdit[]) => onEditsChange?.(sessionId, edits);

  const handleSave = async (updates: AttendanceEdit[]) => {
    await mutateAsync(updates);
  };

  return (
    <AttendanceCard
      date={date}
      title={title}
      isCurrentWeek={isCurrentWeek}
      defaultExpanded={defaultExpanded}
      members={members}
      isMembersLoading={isLoading}
      onSave={handleSave}
      initialEdits={initialEdits}
      onEditsChange={handleEditsChange}
      onExpand={() => setExpanded(true)}
      isSaving={isPending}
    />
  );
}

export { AttendanceSessionCard, type AttendanceSessionCardProps };
