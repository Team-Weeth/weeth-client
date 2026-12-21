'use client';

import { useQueryClient } from '@tanstack/react-query';
import { MemberPageModals } from '@/components/admin/member/MemberPageModals';
import { useMemberBulkActions } from '@/components/admin/member/hooks/useMemberBulkActions';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { useLatestAdminMember } from '@/hooks/queries/admin/useAdminMemberQueries';
import { useCardinals } from '@/hooks/queries/useCardinalsQuery';
import { useClubId, useUserRole } from '@/stores';
import type { Member } from '@/types/admin/member';

interface ScheduleMemberModalsProps {
  member: Member | null;
  onClose: () => void;
}

/** 일정 상세에서 여는 멤버 상세. 멤버 목록 페이지와 같은 변경 기능 제공 */
function ScheduleMemberModals({ member, onClose }: ScheduleMemberModalsProps) {
  const clubId = useClubId();
  const queryClient = useQueryClient();
  const isLead = useUserRole() === 'LEAD';
  const { data: cardinals = [] } = useCardinals();
  const latestMember = useLatestAdminMember(member);
  const {
    forceConfirm,
    setForceConfirm,
    submitCardinalsChange,
    submitChangeRole,
    submitBan,
    submitRestore,
    handleTransferLead,
    handleForceConfirm,
  } = useMemberBulkActions({
    cardinals,
    isLead,
    selectedMembers: [],
    selectedMemberCardinals: [],
    // 참석자 목록에 표시되는 역할도 함께 갱신
    onActionSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules(clubId) }),
  });

  return (
    <MemberPageModals
      detailMember={latestMember}
      forceConfirm={forceConfirm}
      isLead={isLead}
      onCloseDetail={onClose}
      onCloseForceConfirm={() => setForceConfirm(null)}
      onConfirmForceChange={handleForceConfirm}
      onBan={submitBan}
      onRestore={submitRestore}
      onChangeRole={submitChangeRole}
      onChangeCardinals={submitCardinalsChange}
      onTransferLead={handleTransferLead}
    />
  );
}

export { ScheduleMemberModals, type ScheduleMemberModalsProps };
