import { useState } from 'react';

import type { Member } from '@/types/admin/member';
import { getSelectionBanAction } from '@/utils/admin/memberBulkActions';
import { getMemberIds, getSelectedMemberCardinals } from '@/utils/admin/memberPageUtils';

function useMemberSelection(members: Member[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedMemberById, setSelectedMemberById] = useState<Map<string, Member>>(new Map());

  // 추방·복구 후 갱신된 상태를 반영하도록, 현재 목록에 있는 멤버는 선택 시점 값 대신 최신 값 사용
  const latestMemberById = new Map(members.map((member) => [member.id, member]));
  const selectedMembers = Array.from(selectedMemberById.values())
    .filter((member) => selectedIds.has(member.id))
    .map((member) => latestMemberById.get(member.id) ?? member);
  const selectedCount = selectedMembers.length;
  const selectionBanAction = getSelectionBanAction(selectedMembers);
  const selectedClubMemberIds = getMemberIds(selectedMembers);
  const selectedMemberCardinals = getSelectedMemberCardinals(selectedMembers);

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectedMemberById(new Map());
  };

  const handleSelectionChange = (nextIds: Set<string>) => {
    setSelectedIds(nextIds);
    setSelectedMemberById((prev) => {
      const next = new Map(prev);

      next.forEach((_, id) => {
        if (!nextIds.has(id)) next.delete(id);
      });

      members.forEach((member) => {
        if (nextIds.has(member.id)) {
          next.set(member.id, member);
        } else {
          next.delete(member.id);
        }
      });

      return next;
    });
  };

  return {
    selectedIds,
    selectedMemberById,
    selectedMembers,
    selectedCount,
    selectionBanAction,
    selectedClubMemberIds,
    selectedMemberCardinals,
    clearSelection,
    handleSelectionChange,
  };
}

export { useMemberSelection };
