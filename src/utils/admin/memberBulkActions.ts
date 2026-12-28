import type { Member } from '@/types/admin/member';

export function getBulkTargetRole(members: Member[]): 'ADMIN' | 'USER' | null {
  if (members.length === 0) return null;
  if (members.every((m) => m.memberRole === 'USER')) return 'ADMIN';
  if (members.every((m) => m.memberRole === 'ADMIN')) return 'USER';
  return null;
}

export function getBulkBanAction(members: Member[]): 'ban' | 'restore' | null {
  if (members.length === 0) return null;
  if (members.every((m) => m.status === 'BANNED')) return 'restore';
  if (members.every((m) => m.status !== 'BANNED')) return 'ban';
  return null;
}

/** 선택한 멤버들에 적용할 추방/복구 액션. 아무도 선택하지 않았으면 null */
export type SelectionBanAction = ReturnType<typeof getBulkBanAction>;

/** 추방된 멤버와 그렇지 않은 멤버는 함께 선택 불가. 먼저 선택한 쪽과 다른 멤버인지 확인 */
export function isSelectionBlocked(member: Member, selectionBanAction: SelectionBanAction) {
  if (selectionBanAction === null) return false;
  return (member.status === 'BANNED') !== (selectionBanAction === 'restore');
}

/** 전체 선택 대상. 아직 선택이 없으면 추방되지 않은 멤버 우선 */
export function getSelectAllTargets(members: Member[], selectionBanAction: SelectionBanAction) {
  const targets = members.filter(
    (member) => !isSelectionBlocked(member, selectionBanAction ?? 'ban'),
  );
  return targets.length === 0 && selectionBanAction === null ? members : targets;
}
