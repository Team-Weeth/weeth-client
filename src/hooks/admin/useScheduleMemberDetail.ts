import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { adminMemberSearchQueryOptions } from '@/hooks/queries/admin/useAdminMemberQueries';
import { useClubId } from '@/stores';
import { toastError } from '@/stores/useToastStore';
import type { Member } from '@/types/admin/member';
import type { AttendeeInfo } from '@/types/calendar';
import { findScheduleMember } from '@/utils/admin/findScheduleMember';

/** 일정 상세의 주최자·참석자를 눌렀을 때 보여줄 멤버 상세 상태. 못 찾으면 토스트로 안내 */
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

  // TODO: [API] 일정 상세의 주최자·참석자에 clubMemberId 추가 후 이름 검색 대신 id로 조회 (WTH-118)
  const openMember = async (target: AttendeeInfo) => {
    if (!clubId) return;
    const requestId = ++requestIdRef.current;

    let members: Member[];
    try {
      members = await queryClient.fetchQuery(adminMemberSearchQueryOptions(clubId, target.name));
    } catch {
      if (requestId === requestIdRef.current) toastError('멤버 정보를 불러오지 못했습니다.');
      return;
    }
    if (requestId !== requestIdRef.current) return;

    const match = findScheduleMember(target, members);
    if (match.status === 'found') {
      setMember(match.member);
    } else if (match.status === 'ambiguous') {
      toastError('이름이 같은 멤버가 여러 명이라 상세 정보를 열 수 없습니다.');
    } else {
      toastError('멤버 정보를 찾을 수 없습니다.');
    }
  };

  const closeMember = () => {
    requestIdRef.current += 1;
    setMember(null);
  };

  return { member, openMember, closeMember };
}

export { useScheduleMemberDetail };
