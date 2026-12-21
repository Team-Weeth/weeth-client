import type { Member } from '@/types/admin/member';
import type { AttendeeInfo } from '@/types/calendar';

type ScheduleMemberMatch =
  | { status: 'found'; member: Member }
  | { status: 'notFound' }
  | { status: 'ambiguous' };

/**
 * 일정 상세의 주최자·참석자에 해당하는 멤버 판별.
 * 일정 응답에 멤버 id가 없어 이름·학과·프로필 사진으로 대조하고,
 * 한 명으로 좁혀지지 않으면 다른 사람의 정보를 보여주지 않도록 `ambiguous` 반환
 */
// TODO: [API] 일정 상세 응답에 clubMemberId 추가 후 이 파일을 제거하고 id로 대조. 그전까지 동명이인은 멤버 상세를 열지 못할 수 있음 (WTH-118)
function findScheduleMember(target: AttendeeInfo, members: Member[]): ScheduleMemberMatch {
  const candidates = members.filter(
    (member) =>
      member.name === target.name &&
      (!target.department || member.department === target.department),
  );

  if (candidates.length === 0) return { status: 'notFound' };
  if (candidates.length === 1) return { status: 'found', member: candidates[0] };

  const sameImage = target.imageUrl
    ? candidates.filter((member) => member.profileImageUrl === target.imageUrl)
    : [];

  return sameImage.length === 1
    ? { status: 'found', member: sameImage[0] }
    : { status: 'ambiguous' };
}

export { findScheduleMember, type ScheduleMemberMatch };
