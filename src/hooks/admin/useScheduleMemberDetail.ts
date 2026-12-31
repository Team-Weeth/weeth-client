import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { adminMemberDetailQueryOptions } from '@/hooks/queries/admin/useAdminMemberQueries';
import { useClubId } from '@/stores';
import { toastError } from '@/stores/useToastStore';
import type { Member } from '@/types/admin/member';
import type { AttendeeInfo } from '@/types/calendar';

/** 일정 상세의 주최자·참석자를 눌렀을 때 보여줄 멤버 상세 상태. 조회에 실패하면 토스트로 안내 */
function useScheduleMemberDetail() {
  const clubId = useClubId();
  const queryClient = useQueryClient();
  const [member, setMember] = useState<Member | null>(null);
  // 조회 중 다른 사람을 누르거나 화면을 닫으면 먼저 보낸 요청의 결과 무시
  const requestIdRef = useRef(0);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const openMember = async (target: AttendeeInfo) => {
    if (!clubId || target.clubMemberId == null) return;
    const requestId = ++requestIdRef.current;

    try {
      const found = await queryClient.fetchQuery(
        adminMemberDetailQueryOptions(clubId, target.clubMemberId),
      );
      if (requestId === requestIdRef.current) setMember(found);
    } catch {
      if (requestId === requestIdRef.current) toastError('멤버 정보를 불러오지 못했습니다.');
    }
  };

  const closeMember = () => {
    requestIdRef.current += 1;
    setMember(null);
  };

  return { member, openMember, closeMember };
}

export { useScheduleMemberDetail };
