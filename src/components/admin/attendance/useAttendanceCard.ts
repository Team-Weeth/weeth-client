'use client';

import { useState } from 'react';

import { matchesKeyword } from '@/utils/shared/matchesKeyword';

import type { AttendanceMember } from '@/types/admin/attendance';

interface AttendanceEdit {
  id: number;
  status: 'ATTEND' | 'ABSENT';
}

type CardState = 'collapsed' | 'expanded' | 'editing';

interface UseAttendanceCardParams {
  members: AttendanceMember[];
  onSave?: (updates: AttendanceEdit[]) => void | Promise<void>;
  /** 저장하지 않은 변경 목록. 없으면 빈 배열 */
  onEditsChange?: (edits: AttendanceEdit[]) => void;
  /** 마운트 시 이어서 수정할 변경 목록 */
  initialEdits?: AttendanceEdit[];
  defaultExpanded?: boolean;
}

function useAttendanceCard({
  members,
  onSave,
  onEditsChange,
  initialEdits = [],
  defaultExpanded = false,
}: UseAttendanceCardParams) {
  const [cardState, setCardState] = useState<CardState>(() => {
    if (initialEdits.length > 0) return 'editing';
    return defaultExpanded ? 'expanded' : 'collapsed';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [editStatuses, setEditStatuses] = useState<Map<number, 'ATTEND' | 'ABSENT'>>(
    () => new Map(initialEdits.map(({ id, status }) => [id, status])),
  );

  const baseStatuses = new Map<number, 'ATTEND' | 'ABSENT'>();
  members.forEach((m) => {
    if (m.status !== 'PENDING') baseStatuses.set(m.id, m.status);
  });

  // 공백·한글 분해(NFD)·대소문자 표기 차이로 검색 결과가 비지 않도록 matchesKeyword로 비교한다.
  const filteredMembers = members.filter(
    (m) =>
      matchesKeyword(m.name, searchQuery) ||
      matchesKeyword(m.studentId, searchQuery) ||
      matchesKeyword(m.department, searchQuery),
  );

  const isEditing = cardState === 'editing';
  const isCollapsed = cardState === 'collapsed';

  const expand = () => {
    setEditStatuses(new Map());
    onEditsChange?.([]);
    setCardState('expanded');
  };

  const collapse = () => {
    setEditStatuses(new Map());
    onEditsChange?.([]);
    setCardState('collapsed');
  };

  const startEdit = () => {
    setEditStatuses(new Map());
    onEditsChange?.([]);
    setCardState('editing');
  };

  const cancelEdit = () => {
    setEditStatuses(new Map());
    onEditsChange?.([]);
    setCardState('expanded');
  };

  const saveEdit = async () => {
    const updates = Array.from(editStatuses.entries()).map(([id, status]) => ({ id, status }));

    if (updates.length === 0) {
      setCardState('expanded');
      return;
    }

    try {
      await onSave?.(updates);
      setEditStatuses(new Map());
      onEditsChange?.([]);
      setCardState('expanded');
    } catch {
      // error toast is handled by the mutation's onError
    }
  };

  const toggleStatus = (memberId: number, status: 'ATTEND' | 'ABSENT') => {
    const next = new Map(editStatuses);
    const base = baseStatuses.get(memberId);

    if (base === status) next.delete(memberId);
    else next.set(memberId, status); // 변경된 것만 저장

    setEditStatuses(next);
    onEditsChange?.(Array.from(next, ([id, value]) => ({ id, status: value })));
  };

  const getEditStatus = (memberId: number) =>
    editStatuses.get(memberId) ?? baseStatuses.get(memberId);

  const isDirty = editStatuses.size > 0;

  return {
    isCollapsed,
    isEditing,
    isDirty,
    searchQuery,
    setSearchQuery,
    filteredMembers,
    expand,
    collapse,
    startEdit,
    cancelEdit,
    saveEdit,
    toggleStatus,
    getEditStatus,
  };
}

export { useAttendanceCard, type AttendanceEdit, type CardState };
