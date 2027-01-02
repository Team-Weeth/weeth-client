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

/** 현재 선택의 추방 상태. 아무도 선택하지 않았으면 null, 일괄 처리가 일부만 성공해 섞이면 'mixed' */
export type SelectionBanAction = 'ban' | 'restore' | 'mixed' | null;

export function getSelectionBanAction(selectedMembers: Member[]): SelectionBanAction {
  if (selectedMembers.length === 0) return null;
  return getBulkBanAction(selectedMembers) ?? 'mixed';
}

/** 추방된 멤버와 그렇지 않은 멤버는 함께 선택 불가. 아직 선택하지 않은 멤버의 선택을 막을지 확인 */
export function isSelectionBlocked(member: Member, selectionBanAction: SelectionBanAction) {
  if (selectionBanAction === null) return false;
  if (selectionBanAction === 'mixed') return true;
  return (member.status === 'BANNED') !== (selectionBanAction === 'restore');
}

/** 전체 선택 대상. 아직 선택이 없으면 추방되지 않은 멤버 우선 */
export function getSelectAllTargets(members: Member[], selectionBanAction: SelectionBanAction) {
  const targets = members.filter(
    (member) => !isSelectionBlocked(member, selectionBanAction ?? 'ban'),
  );
  return targets.length === 0 && selectionBanAction === null ? members : targets;
}
